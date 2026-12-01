
import Image from "next/image";

export default function Loading() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center">
      <Image
        src="/lumaNeon2.png"
        alt="Luma"
        width={140}
        height={50}
        priority
        className="animate-pulse object-contain"
      />
    </main>
  );
}
