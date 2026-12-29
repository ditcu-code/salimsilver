"use server"

import { createClient } from "@/lib/supabase/server"
import {
  extractClientIp,
  validateTurnstileToken
} from "@/lib/contact-form-security"
import { createClient as createServiceClient } from "@supabase/supabase-js"
import { revalidatePath } from "next/cache"
import { headers } from "next/headers"
import { z } from "zod"

const DISALLOWED_COMMENT_PATTERN = /(?:<[^>]+>|https?:\/\/|www\.)/i

const commentSchema = z.object({
  postId: z.string().uuid(),
  content: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty")
    .max(1000, "Comment is too long")
    .refine(
      (value) => !DISALLOWED_COMMENT_PATTERN.test(value),
      "Links and HTML tags are not allowed in comments"
    ),
  guestName: z
    .string()
    .trim()
    .max(100, "Name is too long")
    .refine(
      (value) => !DISALLOWED_COMMENT_PATTERN.test(value),
      "Links and HTML tags are not allowed in names"
    )
    .optional(),
  guestEmail: z.string().email("Invalid email").optional().or(z.literal(""))
})

export type CommentFormState = {
  success?: boolean
  message?: string
  verificationFailed?: boolean
  resetTurnstile?: boolean
  errors?: {
    content?: string[]
    guestName?: string[]
    guestEmail?: string[]
  }
}

export async function addComment(
  prevState: CommentFormState,
  formData: FormData
): Promise<CommentFormState> {
  const validatedFields = commentSchema.safeParse({
    postId: formData.get("postId"),
    content: formData.get("content"),
    guestName: formData.get("guestName"),
    guestEmail: formData.get("guestEmail")
  })

  if (!validatedFields.success) {
    return {
      success: false,
      errors: validatedFields.error.flatten().fieldErrors,
      message: "Please fix the errors below."
    }
  }

  if (
    process.env.NODE_ENV === "production" &&
    (!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ||
      !process.env.TURNSTILE_SECRET_KEY)
  ) {
    return { success: false, verificationFailed: true, resetTurnstile: true }
  }

  const clientIp = extractClientIp(await headers())
  const verification = await validateTurnstileToken(
    formData.get("cf-turnstile-response"),
    clientIp
  )
  if (!verification.success) {
    return { success: false, verificationFailed: true, resetTurnstile: true }
  }

  const supabase = await createClient()
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) {
    return {
      success: false,
      message: "Failed to add comment. Please try again.",
      resetTurnstile: true
    }
  }
  const serviceClient = createServiceClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  })

  const { postId, content, guestName, guestEmail } = validatedFields.data

  // Check if user is authenticated
  const {
    data: { user }
  } = await supabase.auth.getUser()

  const commentData = {
    post_id: postId,
    content,
    user_id: user?.id,
    guest_name: user ? user.user_metadata.full_name : guestName,
    guest_email: user ? user.email : guestEmail || null
  }

  const { error } = await serviceClient
    .from("blog_comments")
    .insert(commentData)

  if (error) {
    console.error("Error adding comment:", error)
    return {
      success: false,
      message: "Failed to add comment. Please try again.",
      resetTurnstile: true
    }
  }

  const { data: post, error: postError } = await supabase
    .from("posts")
    .select("slug")
    .eq("id", postId)
    .maybeSingle()

  if (!postError && post?.slug) {
    const slug = encodeURIComponent(post.slug)
    for (const prefix of ["", "/en", "/id", "/nl"]) {
      revalidatePath(`${prefix}/blog/${slug}`)
    }
  } else {
    revalidatePath("/[locale]/blog/[slug]", "page")
  }

  return {
    success: true,
    message: "Comment added successfully!",
    resetTurnstile: true
  }
}

export async function getComments(postId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("blog_comments")
    .select("*, user:public_authors(id, full_name, avatar_url)")
    .eq("post_id", postId)
    .eq("is_approved", true)
    .order("created_at", { ascending: true })

  if (error) {
    console.error("Error fetching comments:", error)
    return []
  }

  return data
}
