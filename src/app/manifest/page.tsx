"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

export default function Home() {
  const [state, setState] = useState<string | null>(null);
  useEffect(() => {
    const state = self.crypto.randomUUID();
    window.localStorage.setItem("state", state);
    setState(state);
  }, []);
  const url =
    state != null
      ? `https://github.com/settings/apps/new?state=${state}`
      : null;

  const initialJson = JSON.stringify(
    {
      name: "Octoapp",
      url: `${process.env.NEXT_PUBLIC_VERCEL_URL}`,
      hook_attributes: {
        url: `${process.env.NEXT_PUBLIC_VERCEL_URL}/github/events`,
      },
      redirect_url: `${process.env.NEXT_PUBLIC_VERCEL_URL}/redirect`,
      callback_urls: [`${process.env.NEXT_PUBLIC_VERCEL_URL}/callback`],
      public: true,
      default_permissions: {
        issues: "write",
        checks: "write",
      },
      default_events: ["issues", "issue_comment", "check_suite", "check_run"],
    },
    null,
    2,
  );

  return (
    <div className="font-sans grid grid-rows-[20px_1fr_20px] items-center justify-items-center min-h-screen p-8 pb-20 gap-16 sm:p-20">
      <main className="flex flex-col gap-[32px] row-start-2 items-center sm:items-start">
        <form id="form" action={url ?? ""} method="post">
          <label htmlFor="manifest">Register a GitHub App Manifest:</label>
          <br />
          <textarea
            name="manifest"
            id="manifest"
            cols={100}
            rows={30}
            defaultValue={initialJson}
          />
          <br />
          <input type="submit" value="Submit" />
        </form>
      </main>
      <footer className="row-start-3 flex gap-[24px] flex-wrap items-center justify-center"></footer>
    </div>
  );
}
