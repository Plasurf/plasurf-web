import { z } from "zod";

export const profileFormSchema = z.object({
  nickname: z.string().trim().max(20, "닉네임은 20자 이하로 입력해 주세요."),
  bio: z.string().trim().max(200, "소개는 200자 이하로 입력해 주세요."),
  visibility: z.enum(["public", "private"]),
});
export type ProfileFormValues = z.infer<typeof profileFormSchema>;
