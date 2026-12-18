declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    SFINGE_ACCESS_KEY?: string;
    SFINGE_TRUST_PROXY?: string;
  }
}
