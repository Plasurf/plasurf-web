import { z } from "zod";
import { MAX_BIO, MAX_NICKNAME } from "@/lib/data/profiles";
import { textLength } from "@/lib/data/text";
import { normalizeUsername, usernameProblem } from "@/lib/data/username";

// Lengths follow the common input rule (trim, NFC, code points), like the store.
export const profileFormSchema = z.object({
  username: z.string().superRefine((value, context) => {
    const problem = usernameProblem(normalizeUsername(value));
    if (problem) context.addIssue({ code: "custom", message: problem });
  }),
  nickname: z.string().refine((value) => textLength(value) <= MAX_NICKNAME, "닉네임은 20자 이하로 입력해 주세요."),
  bio: z.string().refine((value) => textLength(value) <= MAX_BIO, "소개는 200자 이하로 입력해 주세요."),
  visibility: z.enum(["public", "private"]),
});
export type ProfileFormValues = z.infer<typeof profileFormSchema>;
