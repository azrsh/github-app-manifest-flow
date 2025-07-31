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

  const clientId = process.env.NEXT_PUBLIC_GITHUB_CLIENT_ID;
  const url = `https://github.com/login/oauth/authorize?scope=user:email&client_id=${clientId}&state=${state}`;

  return (
    <div className="font-sans grid grid-rows-[20px_1fr_20px] items-center justify-items-center min-h-screen p-8 pb-20 gap-16 sm:p-20">
      <main className="flex flex-col gap-[32px] row-start-2 items-center sm:items-start">
        <p>Well, hello there!</p>
        <p>
          We're going to now talk to the GitHub API. Ready?{" "}
          <a href={url}>Click here</a> to begin!
        </p>
        <p>
          If that link doesn't work, remember to provide your own{" "}
          <a href="/apps/building-oauth-apps/authorizing-oauth-apps/">
            Client ID
          </a>
          !
        </p>
      </main>
      <footer className="row-start-3 flex gap-[24px] flex-wrap items-center justify-center"></footer>
    </div>
  );
}
