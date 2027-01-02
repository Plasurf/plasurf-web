import { usesFakeServer } from "@/lib/data/mode";
import { DEMO_CODE } from "@/lib/mock/demo-code";

/**
 * The code that always works, for trying the screens: only while the fake
 * server answers (no mail is sent then). With the member API a real mail
 * carries the code, so saying "123456" would be wrong (#107).
 */
export function DemoCodeNote({ show = usesFakeServer }: { show?: boolean }) {
  if (!show) return null;
  return (
    <div className="prototype-code-note">
      화면 체험용 인증 코드 <strong>{DEMO_CODE}</strong>
      <span>실제 메일은 발송되지 않아요.</span>
    </div>
  );
}
