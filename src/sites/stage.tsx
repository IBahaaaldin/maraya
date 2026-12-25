import '@fontsource-variable/readex-pro';
import './sites.css';
import type { Action, Condition, Shell, ShellAction, SiteId } from './core.ts';
import { SITES } from './registry.tsx';
import { UiContext } from './ui.tsx';

/** Draws one moment of a site. The harness, the replays and the live demo all use this. */
export function Stage(props: {
  site: SiteId;
  condition: Condition;
  shell: Shell<unknown>;
  send(action: ShellAction<Action>): void;
}) {
  const { site, condition, shell, send } = props;
  const { View } = SITES[site]!;
  const setOpen = (id: string | null) => send({ type: 'ui/open', id } as ShellAction<Action>);
  return (
    <UiContext.Provider value={{ ...condition, open: shell.open, setOpen }}>
      <div class={`stage ${site}`} lang={condition.lang} dir={condition.dir}>
        <View s={shell.data} send={send} />
      </div>
    </UiContext.Provider>
  );
}
