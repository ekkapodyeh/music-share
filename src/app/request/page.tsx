import { redirect } from "next/navigation";
import { readTokens } from "@/lib/tokenStore";
import { RequestUI } from "@/components/RequestUI";

export const dynamic = "force-dynamic";

export default async function RequestPage() {
  const tokens = await readTokens();
  if (!tokens) {
    redirect("/");
  }
  return <RequestUI />;
}
