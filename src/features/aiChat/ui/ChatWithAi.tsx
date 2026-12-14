"use client";

import { Button, Dropdown, onError, toast } from "@/components/ui";
import Icon from "@/components/Icon";
import { aiPrompt, CHAT_SITES } from "../model/view";
import { useCurrentViewNow } from "./currentView";

const LABEL = "Chat with AI";

/**
 * The "Chat with AI" button in the title row of a page that reports its view (`useCurrentView`): copies a prompt with
 * the view on the screen, its facts and how to link to another view, or opens a chat site with it. Nothing without a view.
 */
export default function ChatWithAi() {
  const now = useCurrentViewNow();
  if (!now) return null;
  const prompt = () => aiPrompt(now.view, window.location.origin);

  const copy = async (text: string) => {
    if (!navigator.clipboard) throw new Error("no clipboard");
    await navigator.clipboard.writeText(text);
  };
  const copyPrompt = async () => {
    try {
      await copy(prompt());
      toast("Prompt copied. Paste it into your AI chat.");
    } catch (e) {
      onError(e, "Couldn't copy the prompt. Try again.");
    }
  };
  const open = (site: (typeof CHAT_SITES)[number]) => {
    const text = prompt();
    // opened first, inside the click, so the browser doesn't block the new tab while the copy waits
    window.open(site.url(text), "_blank", "noopener");
    copy(text).then(
      () => toast("Prompt copied too. Paste it into the chat if it isn't there."),
      () => {},
    );
  };

  return (
    <Dropdown label={LABEL} width="w-80" button={<span className="flex items-center gap-1.5 px-1 text-xs"><Icon name="sparkles" size={14} />{LABEL}</span>}>
      <p className="leading-relaxed">
        Ask your own AI about what this page shows. The prompt holds the view on the screen and its frets, and asks the AI to answer with links that open each chord on this page.
      </p>
      <div className="flex flex-col gap-1.5">
        <Button size="sm" onClick={copyPrompt}>Copy prompt</Button>
        {CHAT_SITES.map((s) => <Button key={s.id} size="sm" onClick={() => open(s)}>{s.label}</Button>)}
      </div>
    </Dropdown>
  );
}
