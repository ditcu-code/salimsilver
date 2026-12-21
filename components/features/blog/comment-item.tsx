import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { BlogComment } from "@/lib/types"
import { formatDate } from "@/lib/utils"

interface CommentItemProps {
  comment: BlogComment
}

export function CommentItem({ comment }: CommentItemProps) {
  const authorName =
    comment.user?.full_name || comment.guest_name || "Anonymous"
  const authorInitial = authorName.charAt(0).toUpperCase()
  const avatarUrl = comment.user?.avatar_url

  return (
    <div className="flex gap-4 overflow-hidden rounded-lg border bg-card p-4 text-card-foreground">
      <Avatar className="h-10 w-10 shrink-0">
        <AvatarImage src={avatarUrl || ""} alt={authorName} />
        <AvatarFallback>{authorInitial}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-sm leading-none font-medium">
            {authorName}
          </p>
          <p className="text-muted-foreground shrink-0 text-xs">
            {formatDate(comment.created_at)}
          </p>
        </div>
        <p className="text-foreground/80 text-sm whitespace-pre-line break-words wrap-anywhere">
          {comment.content}
        </p>
      </div>
    </div>
  )
}
