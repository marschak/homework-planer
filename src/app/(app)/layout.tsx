import { Nav } from "@/components/nav";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <div className="pb-24">{children}</div>
      <Nav />
    </>
  );
}
