import { createHandler, assistantConfig } from './handler.ts';

// Supabase's Deno runtime supplies these globals. Keep the rest portable for offline tests.
declare const Deno: {
  env: { get(key: string): string | undefined };
  serve(handler: (request: Request) => Promise<Response>): void;
};

Deno.serve(createHandler(assistantConfig(key => Deno.env.get(key))));
