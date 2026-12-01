import { z } from "zod";

export const signupFormSchema = z.object({
  email: z.email("올바른 이메일 주소를 입력해 주세요."),
  code: z.string().regex(/^\d{6}$/, "인증 코드 6자리를 입력해 주세요."),
  username: z
    .string()
    .regex(
      /^[a-z0-9_.]{1,30}$/,
      "사용자명은 영문 소문자·숫자·밑줄·마침표로 1~30자 입력해 주세요.",
    ),
  nickname: z.string().trim().max(20, "닉네임은 20자 이하로 입력해 주세요."),
});
export type SignupFormValues = z.infer<typeof signupFormSchema>;
