import { expect, test } from "@playwright/test"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { join } from "node:path"
import { runInNewContext } from "node:vm"
import ts from "typescript"

test("comment insertion requires server-side verification", async () => {
  const source = readFileSync(
    join(process.cwd(), "lib/actions/comment.ts"),
    "utf8"
  )
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020
    }
  }).outputText
  const inserts: unknown[] = []
  const verifiedTokens: unknown[] = []
  const localRequire = createRequire(join(process.cwd(), "package.json"))
  const exports: Record<string, unknown> = {}
  const modules: Record<string, unknown> = {
    "@/lib/contact-form-security": {
      extractClientIp: () => "127.0.0.1",
      validateTurnstileToken: async (token: unknown) => {
        verifiedTokens.push(token)
        return { success: token === "valid-token", errorCodes: [] }
      }
    },
    "@/lib/supabase/server": {
      createClient: async () => ({
        auth: { getUser: async () => ({ data: { user: null } }) },
        from: () => ({
          select: () => ({
            eq: () => ({ maybeSingle: async () => ({ data: null }) })
          })
        })
      })
    },
    "@supabase/supabase-js": {
      createClient: () => ({
        from: () => ({
          insert: async (data: unknown) => {
            inserts.push(data)
            return { error: null }
          }
        })
      })
    },
    "next/cache": { revalidatePath: () => {} },
    "next/headers": { headers: async () => new Headers() }
  }
  runInNewContext(compiled, {
    exports,
    require: (name: string) => modules[name] ?? localRequire(name),
    process: {
      env: {
        NODE_ENV: "production",
        NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site-key",
        TURNSTILE_SECRET_KEY: "secret-key",
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY: "service-key"
      }
    },
    console
  })
  const addComment = exports.addComment as (
    state: object,
    data: FormData
  ) => Promise<{
    success?: boolean
    verificationFailed?: boolean
    resetTurnstile?: boolean
  }>
  const form = new FormData()
  form.set("postId", "123e4567-e89b-42d3-a456-426614174000")
  form.set("content", "Hello")
  form.set("guestName", "Guest")
  form.set("guestEmail", "")

  for (const token of ["", "invalid-token"]) {
    form.set("cf-turnstile-response", token)
    const result = await addComment({}, form)
    expect(result.verificationFailed).toBe(true)
    expect(result.resetTurnstile).toBe(true)
    expect(inserts).toHaveLength(0)
  }

  form.set("cf-turnstile-response", "valid-token")
  const result = await addComment({}, form)
  expect(result.success).toBe(true)
  expect(result.resetTurnstile).toBe(true)
  expect(verifiedTokens).toEqual(["", "invalid-token", "valid-token"])
  expect(inserts).toHaveLength(1)
})
