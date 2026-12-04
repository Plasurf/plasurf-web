import { z } from "zod";
import { MAX_NICKNAME } from "@/lib/data/profiles";
import { textLength, tooLongMessage } from "@/lib/data/text";
import { normalizeUsername, usernameProblem } from "@/lib/data/username";

// Same username and length rules as the profile editor and the store.
export const signupFormSchema = z.object({
  email: z.email("올바른 이메일 주소를 입력해 주세요."),
  code: z.string().regex(/^\d{6}$/, "인증 코드 6자리를 입력해 주세요."),
  username: z.string().superRefine((value, context) => {
    const problem = usernameProblem(normalizeUsername(value));
    if (problem) context.addIssue({ code: "custom", message: problem });
  }),
  nickname: z.string().refine((value) => textLength(value) <= MAX_NICKNAME, tooLongMessage("닉네임은", MAX_NICKNAME)),
  // Email sign-ups only; checked by the profile step when needed.
  password: z.string(),
  passwordConfirm: z.string(),
});
export type SignupFormValues = z.infer<typeof signupFormSchema>;
