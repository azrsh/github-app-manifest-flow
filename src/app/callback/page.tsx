"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export default function Home() {
  const searchParams = useSearchParams();
  const code = searchParams.get("code");
  const actualState = searchParams.get("state");

  const [expectedState, setState] = useState<string | null>(null);
  useEffect(() => {
    const state = window.localStorage.getItem("state");
    setState(state);
  }, []);

  return (
    <div className="font-sans grid grid-rows-[20px_1fr_20px] items-center justify-items-center min-h-screen p-8 pb-20 gap-16 sm:p-20">
      <main className="flex flex-col gap-[32px] row-start-2 items-center sm:items-start">
        code: {code} <br />
        state: {actualState} <br />
        stored state: {expectedState} <br />
      </main>
      <footer className="row-start-3 flex gap-[24px] flex-wrap items-center justify-center"></footer>
    </div>
  );
}
