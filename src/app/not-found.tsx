import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F8F7F4] px-6 text-center">
      <BrandMark className="mb-5 h-11 w-11" />
      <p className="font-mono text-xs font-semibold uppercase tracking-widest text-[#0F5C4D]">
        404 · Not Found
      </p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#141413]">
        That page doesn&apos;t exist
      </h1>
      <p className="mt-2 max-w-sm text-sm text-[#5C5A55]">
        The link you followed may have moved or been removed. Head back to your workspace or sign in
        page.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Link
          href="/dashboard"
          className="rounded-xl bg-[#0F5C4D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B463B]"
        >
          Go to dashboard
        </Link>
        <Link
          href="/login"
          className="rounded-xl border border-[#E7E5E0] bg-white px-4 py-2.5 text-sm font-semibold text-[#141413] hover:bg-[#F1EFEA]"
        >
          Sign in
        </Link>
      </div>
    </main>
  );
}
