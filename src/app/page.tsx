import { redirect } from "next/navigation";
import { connection } from "next/server";
import { today } from "@/lib/dates";

export default async function Home() {
  await connection();
  redirect(`/day/${today()}`);
}
