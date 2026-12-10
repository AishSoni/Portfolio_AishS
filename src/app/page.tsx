import { connection } from "next/server";
import CourtyardClient from "../features/courtyard/CourtyardClient";

export default async function Page() {
  await connection();
  return <CourtyardClient />;
}
