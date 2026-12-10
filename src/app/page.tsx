import { connection } from "next/server";
import CourtyardClient from "../features/courtyard/CourtyardClient";
import { readCourtyardPresets } from "../server/courtyard-presets";

export default async function Page() {
  await connection();
  return <CourtyardClient presets={await readCourtyardPresets()} />;
}
