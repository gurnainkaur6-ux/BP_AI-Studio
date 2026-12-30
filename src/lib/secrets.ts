export interface SecretProvider {
  readonly name: 'env' | 'gcp-secret-manager';
  getSecret(key: string): Promise<string | undefined>;
}

const SECRET_KEY_PATTERN = /^[A-Z0-9_]+$/;

function assertValidSecretKey(key: string): void {
  if (!SECRET_KEY_PATTERN.test(key)) {
    throw new Error(`Invalid secret key format: ${key}`);
  }
}

export class EnvSecretProvider implements SecretProvider {
  readonly name = 'env' as const;

  constructor(private readonly env: NodeJS.ProcessEnv = process.env) {}

  async getSecret(key: string): Promise<string | undefined> {
    assertValidSecretKey(key);
    const val = this.env[key];
    return val && val.trim().length > 0 ? val : undefined;
  }
}

/**
 * Fetches secret versions from Google Cloud Secret Manager using Application Default
 * Credentials via the Cloud Run metadata server (zero static keys stored on disk).
 */
export class GcpSecretManagerProvider implements SecretProvider {
  readonly name = 'gcp-secret-manager' as const;
  private readonly cache = new Map<string, string>();

  constructor(
    private readonly projectId: string,
    private readonly envPrefix: string,
  ) {
    if (!/^[a-z][a-z0-9-]{4,29}$/.test(projectId)) {
      throw new Error('Invalid GCP_PROJECT_ID for Secret Manager');
    }
  }

  private async fetchAccessToken(): Promise<string> {
    const res = await fetch(
      'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
      { headers: { 'Metadata-Flavor': 'Google' } },
    );
    if (!res.ok) {
      throw new Error(`Unable to obtain workload identity token (${res.status})`);
    }
    const data = (await res.json()) as { access_token?: string };
    if (!data.access_token) {
      throw new Error('Workload identity token response missing access_token');
    }
    return data.access_token;
  }

  async getSecret(key: string): Promise<string | undefined> {
    assertValidSecretKey(key);
    if (this.cache.has(key)) {
      return this.cache.get(key);
    }

    // Prefer already-mounted secret environment variables (Cloud Run secret volume/env binding).
    const mounted = process.env[key];
    if (mounted && mounted.trim().length > 0) {
      this.cache.set(key, mounted);
      return mounted;
    }

    const secretName = `${this.envPrefix}-${key.toLowerCase().replaceAll('_', '-')}`;
    const token = await this.fetchAccessToken();
    const url = `https://secretmanager.googleapis.com/v1/projects/${encodeURIComponent(
      this.projectId,
    )}/secrets/${encodeURIComponent(secretName)}/versions/latest:access`;

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 404) {
      return undefined;
    }
    if (!res.ok) {
      throw new Error(`Secret Manager lookup failed (${res.status})`);
    }
    const payload = (await res.json()) as { payload?: { data?: string } };
    if (!payload.payload?.data) {
      return undefined;
    }
    const decoded = Buffer.from(payload.payload.data, 'base64').toString('utf8');
    this.cache.set(key, decoded);
    return decoded;
  }
}

export function createSecretProvider(options: {
  provider: 'env' | 'gcp-secret-manager';
  appEnv: 'development' | 'staging' | 'production';
  gcpProjectId?: string;
}): SecretProvider {
  if (options.provider === 'gcp-secret-manager') {
    if (!options.gcpProjectId) {
      throw new Error('GCP_PROJECT_ID is required when SECRET_PROVIDER=gcp-secret-manager');
    }
    return new GcpSecretManagerProvider(options.gcpProjectId, options.appEnv);
  }
  return new EnvSecretProvider();
}

export function redactSecret(value: string | undefined): string {
  if (!value) return '[unset]';
  if (value.length <= 6) return '***';
  return `${value.slice(0, 2)}***${value.slice(-2)}`;
}
