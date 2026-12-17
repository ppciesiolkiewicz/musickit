import Image from "@/app/learn/[slug]/opengraph-image";

export { alt, size, contentType } from "@/app/learn/[slug]/opengraph-image";

export default function ExtensionImage() {
  return Image({ params: Promise.resolve({ slug: "music-theory-extension-for-ultimate-guitar" }) });
}
