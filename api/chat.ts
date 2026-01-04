import type { VercelRequest, VercelResponse } from '@vercel/node';
import chatRoutes from '../src/routes/chat.js';

/**
 * Vercel serverless function adapter for chat completions endpoint
 *
 * WARNING: Vercel has timeout limits:
 * - Free tier: 10 seconds
 * - Pro tier: 60 seconds
 *
 * Agent loops with multiple iterations may timeout on Vercel.
 * Consider using Railway or Render for production deployments.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Only allow POST requests
  if (req.method !== 'POST') {
    res.status(405).json({
      error: {
        message: 'Method not allowed',
        type: 'invalid_request_error',
        code: 'method_not_allowed',
      },
    });
    return;
  }

  // Create Express-like request/response objects
  const mockReq = {
    ...req,
    body: req.body,
    path: '/completions',
    on: (event: string, callback: () => void) => {
      if (event === 'close') {
        // Vercel doesn't support connection close events reliably
      }
    },
  };

  const mockRes = {
    ...res,
    headersSent: false,
    writableEnded: false,
    setHeader: (name: string, value: string) => {
      res.setHeader(name, value);
      return mockRes;
    },
    write: (chunk: string) => {
      res.write(chunk);
      return true;
    },
    end: () => {
      mockRes.writableEnded = true;
      res.end();
    },
    status: (code: number) => {
      res.status(code);
      return mockRes;
    },
    json: (body: any) => {
      res.json(body);
      return mockRes;
    },
  };

  // Call the chat route handler
  try {
    await new Promise<void>((resolve, reject) => {
      // Import and call the route handler
      chatRoutes.handle(mockReq as any, mockRes as any, (err: any) => {
        if (err) reject(err);
        else resolve();
      });
    });
  } catch (error) {
    if (!mockRes.headersSent) {
      res.status(500).json({
        error: {
          message: error instanceof Error ? error.message : 'Unknown error',
          type: 'internal_server_error',
          code: 'internal_error',
        },
      });
    }
  }
}
