// A tiny "attachments" service, standing in for Basecamp's file uploads.
//   PUT  /files/:key   store the request body
//   GET  /files/:key   stream it back
//   GET  /up           health check (Kamal's proxy polls this before switching traffic)
// Storage is any S3-compatible endpoint, chosen by environment variables (see s3.js).
import { createServer } from 'node:http';
import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { s3FromEnv } from './s3.js';

const { client, bucket } = s3FromEnv();
const port = Number(process.env.PORT ?? 3000);

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/up') return res.writeHead(200).end('ok');
    const m = url.pathname.match(/^\/files\/(.+)$/);
    if (!m) return res.writeHead(404).end('not found');
    const key = decodeURIComponent(m[1]);

    if (req.method === 'PUT') {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = Buffer.concat(chunks);
      await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body }));
      return res.writeHead(201, { 'content-type': 'application/json' }).end(JSON.stringify({ key, bytes: body.length }));
    }
    if (req.method === 'GET') {
      const obj = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      res.writeHead(200, { 'content-type': obj.ContentType ?? 'application/octet-stream' });
      for await (const c of obj.Body) res.write(c);
      return res.end();
    }
    res.writeHead(405).end('method not allowed');
  } catch (err) {
    const code = err?.$metadata?.httpStatusCode === 404 || err?.name === 'NoSuchKey' ? 404 : 500;
    res.writeHead(code).end(String(err?.message ?? err));
  }
});

server.listen(port, () => console.log(`attachments service on :${port}, bucket "${bucket}"`));
