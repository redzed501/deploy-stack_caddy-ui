import fs from 'fs';
import path from 'path';
import { CertificateFile } from '../types';

const CERTS_PATH = process.env.CERTS_PATH || '/etc/caddy/certs';

export class CertificateService {
  /**
   * List all certificate files in the certs directory
   */
  async listCertificates(): Promise<CertificateFile[]> {
    try {
      // Check if directory exists
      if (!fs.existsSync(CERTS_PATH)) {
        console.warn(`Certificate directory does not exist: ${CERTS_PATH}`);
        return [];
      }

      // Read directory contents
      const files = fs.readdirSync(CERTS_PATH);

      // Filter and categorize files
      const certificates: CertificateFile[] = files
        .map((filename) => {
          const fullPath = path.join(CERTS_PATH, filename);
          const stat = fs.statSync(fullPath);

          // Only include files (not directories)
          if (!stat.isFile()) {
            return null;
          }

          // Determine file type based on extension
          let type: 'cert' | 'key' | 'other' = 'other';
          if (filename.endsWith('.crt') || filename.endsWith('.pem') || filename.endsWith('.cer')) {
            type = 'cert';
          } else if (filename.endsWith('.key')) {
            type = 'key';
          }

          return {
            name: filename,
            type,
            path: `/etc/caddy/certs/${filename}`,
          };
        })
        .filter((file): file is CertificateFile => file !== null);

      return certificates;
    } catch (error) {
      console.error('Failed to list certificates:', error);
      throw error;
    }
  }

  /**
   * Group certificates by base name (without extension)
   * Returns certificate pairs (cert + key)
   */
  async getCertificatePairs(): Promise<Array<{ basename: string; cert: string | null; key: string | null }>> {
    const files = await this.listCertificates();

    // Group files by basename
    const grouped = new Map<string, { cert: string | null; key: string | null }>();

    files.forEach((file) => {
      // Extract basename (filename without extension)
      const basename = file.name.replace(/\.(crt|pem|cer|key)$/, '');

      if (!grouped.has(basename)) {
        grouped.set(basename, { cert: null, key: null });
      }

      const entry = grouped.get(basename)!;
      if (file.type === 'cert') {
        entry.cert = file.path;
      } else if (file.type === 'key') {
        entry.key = file.path;
      }
    });

    // Convert to array
    return Array.from(grouped.entries()).map(([basename, { cert, key }]) => ({
      basename,
      cert,
      key,
    }));
  }
}
