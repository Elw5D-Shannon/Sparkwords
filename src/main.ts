import { ItemView, Notice, Plugin } from 'obsidian';
import { mount, storage } from './core';
import { openExternal } from './desktop';

const type = 'sparkwords-panel';

class Panel extends ItemView {
  store: any;
  wide = false;
  refresh?: any;

  getViewType() {
    return this.wide ? 'sparkwords-map' : type;
  }

  getDisplayText() {
    return 'Sparkwords';
  }

  async onOpen() {
    this.contentEl.empty();
    this.refresh = mount(this.contentEl, this.store, undefined, this.wide);
    await this.refresh();
  }

  async onClose() {
    this.refresh?.destroy();
  }
}

export default class extends Plugin {
  onload() {
    const store: any = storage(this.app.vault);
    const ws = this.app.workspace;
    store.open = (w: string) =>
      openExternal('eudic://dict/' + encodeURIComponent(w)).catch((e: Error) => new Notice(e.message));

    this.registerView(type, (l) => {
      const p = new Panel(l);
      p.store = store;
      return p;
    });
    this.registerView('sparkwords-map', (l) => {
      const p = new Panel(l);
      p.store = store;
      p.wide = true;
      return p;
    });

    this.addCommand({
      id: 'split-map',
      name: '左侧词图 · 右侧快查',
      callback: async () => {
        const original = ws.activeLeaf;
        for (const [kind, left] of [
          ['sparkwords-map', true],
          [type, false]
        ] as const) {
          const dock = left ? ws.leftSplit : ws.rightSplit;
          let leaf = ws.getLeavesOfType(kind).find((l) => l.getRoot() === dock);
          if (!leaf) {
            leaf = left ? ws.getLeftLeaf(false) : ws.getRightLeaf(false);
            if (!leaf) continue;
            await leaf.setViewState({ type: kind });
          }
          await ws.revealLeaf(leaf);
          (leaf.view as any).refresh();
        }
        if (original) ws.setActiveLeaf(original, { focus: true });
      }
    });

    this.addCommand({
      id: 'map',
      name: '打开词卡画布',
      callback: async () => {
        let l = ws.getLeavesOfType('sparkwords-map')[0];
        if (!l) {
          l = ws.getLeaf('tab');
          await l.setViewState({ type: 'sparkwords-map' });
        }
        await ws.revealLeaf(l);
        (l.view as any).refresh();
      }
    });

    const show = async (s?: string) => {
      try {
        const x = s ? await store.lookup(s) : null;
        if (x) store.open(x);
        let l = ws.getLeavesOfType(type)[0];
        if (!l) {
          const right = ws.getRightLeaf(false);
          if (!right) throw Error('无法打开侧栏');
          l = right;
          await l.setViewState({ type });
        }
        await ws.revealLeaf(l);
        (l.view as any).refresh(x);
      } catch (e: any) {
        new Notice(e.message);
      }
    };

    this.addCommand({
      id: 'open',
      name: '词汇工作台',
      callback: () => show()
    });

    this.addCommand({
      id: 'lookup',
      name: '欧路快速查词',
      callback: () => {
        const s =
          this.app.workspace.activeEditor?.editor?.getSelection() ||
          window.getSelection()?.toString();
        if (s) show(s);
        else show();
      }
    });

    this.registerEvent(
      ws.on('editor-menu', (menu, editor) => {
        const s = editor.getSelection();
        if (s) menu.addItem((i) => i.setTitle('欧路快速查词').onClick(() => show(s)));
      })
    );
  }
}
