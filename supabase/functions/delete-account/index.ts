import { deletionHandler } from './handler.ts';
declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (req: Request) => Promise<Response>): void;
};
Deno.serve(deletionHandler((k) => Deno.env.get(k)));
