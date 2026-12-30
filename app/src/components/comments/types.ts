export interface CommentWithProfile {
  id: string
  comment_text: string
  user_id: string
  created_at: string
  upvotes: number
  parent_comment_id?: string
  motion_id?: string
  replies?: CommentWithProfile[]
  profile?: {
    display_name?: string
    full_name?: string
    username?: string
    avatar_url?: string
    user_role: string
  }
}

export interface CommentItemProps {
  comment: CommentWithProfile
  user: any
  userProfile: any
  onUpvote: (commentId: string, hasUpvoted: boolean) => void
  onDelete: (commentId: string) => void
  categoryColor?: string
  motionId: string
  isReply?: boolean
}

export interface ReplyFormProps {
  onSubmit: (text: string) => void
  onCancel: () => void
  placeholder: string
  categoryColor?: string
  isLoading?: boolean
}