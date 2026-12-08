import Link from "next/link";
export default function NotFound() {
  return <div className="mx-auto max-w-6xl px-5 py-20"><h1 className="font-display text-3xl font-bold">We couldn’t find that page.</h1><Link href="/" className="mt-4 inline-block text-accent underline">Back to all products</Link></div>;
}
