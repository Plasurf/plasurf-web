import { z } from "zod";
import { MAX_BIO, MAX_NICKNAME } from "@/lib/data/profiles";
import { textLength, tooLongMessage } from "@/lib/data/text";
import { normalizeUsername, usernameProblem } from "@/lib/data/username";

// Lengths follow the common input rule (trim, NFC, code points), like the store.
export const profileFormSchema = z.object({
  username: z.string().superRefine((value, context) => {
    const problem = usernameProblem(normalizeUsername(value));
    if (problem) context.addIssue({ code: "custom", message: problem });
  }),
  nickname: z.string().refine((value) => textLength(value) <= MAX_NICKNAME, tooLongMessage("닉네임은", MAX_NICKNAME)),
  bio: z.string().refine((value) => textLength(value) <= MAX_BIO, tooLongMessage("소개는", MAX_BIO)),
  visibility: z.enum(["public", "private"]),
});
export type ProfileFormValues = z.infer<typeof profileFormSchema>;
