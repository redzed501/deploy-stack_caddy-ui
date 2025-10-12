import { Router, Request, Response } from 'express';
import { CertificateService } from '../services/certificate.service';
import { authenticateToken } from '../middleware/auth';

const router = Router();
const certificateService = new CertificateService();

// All routes require authentication
router.use(authenticateToken);

/**
 * GET /api/certificates
 * List all certificate files
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const certificates = await certificateService.listCertificates();
    return res.json({ certificates });
  } catch (error) {
    console.error('Failed to list certificates:', error);
    return res.status(500).json({ error: 'Failed to list certificates' });
  }
});

/**
 * GET /api/certificates/pairs
 * Get certificate pairs (cert + key grouped by basename)
 */
router.get('/pairs', async (req: Request, res: Response) => {
  try {
    const pairs = await certificateService.getCertificatePairs();
    return res.json({ pairs });
  } catch (error) {
    console.error('Failed to get certificate pairs:', error);
    return res.status(500).json({ error: 'Failed to get certificate pairs' });
  }
});

export default router;
