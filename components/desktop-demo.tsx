import { DesktopOS } from "@/components/ui/desktop-os";
export default function Demo() {
  return (
    <div className="flex min-h-screen w-full items-center justify-center p-2 sm:p-6">
      <DesktopOS
        className="h-[760px] max-h-[calc(100dvh-16px)] sm:max-h-[calc(100dvh-48px)] max-w-[1280px] shadow-2xl"
        user={{ name: "Mouse Zayd", email: "mouse@acme.dev" }}
        defaultOpen={["analytics", "agents"]}
      />
    </div>
  );
}
