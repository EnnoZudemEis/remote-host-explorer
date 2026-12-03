import * as vscode from 'vscode';
import * as path from 'path';
import { t } from '../l10n';
import { PendingState } from '../pending/pendingState';

/** A local file that still has to go to at least one server. */
export class ChangesFileNode extends vscode.TreeItem {
  constructor(public readonly rel: string, public readonly servers: string[], public readonly local: vscode.Uri) {
    super(path.posix.basename(rel), vscode.TreeItemCollapsibleState.None);
    this.id = `changes-file:${rel}`;
    this.contextValue = 'changesFile';
    this.resourceUri = local;
    this.iconPath = vscode.ThemeIcon.File;
    this.description = servers.join(', ');
    this.tooltip = `${rel}\n→ ${servers.join(', ')}`;
    this.command = { command: 'remoteHost.changes.open', title: t('Compare with Server'), arguments: [this] };
  }
}

export class ChangesFolderNode extends vscode.TreeItem {
  children: (ChangesFolderNode | ChangesFileNode)[] = [];
  constructor(public rel: string, label: string) {
    super(label, vscode.TreeItemCollapsibleState.Expanded);
    this.id = `changes-folder:${rel}`;
    this.contextValue = 'changesFolder';
    this.iconPath = vscode.ThemeIcon.Folder;
  }

  files(): ChangesFileNode[] {
    return this.children.flatMap((c) => (c instanceof ChangesFolderNode ? c.files() : [c]));
  }
}

export type ChangesNode = ChangesFolderNode | ChangesFileNode;

/** All locally changed files over all servers, independent of any connection. */
export class ChangesTreeProvider implements vscode.TreeDataProvider<ChangesNode> {
  private emitter = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this.emitter.event;

  constructor(private state: () => PendingState, private workspaceRoot: () => string | undefined) {}

  refresh(): void {
    this.emitter.fire();
  }

  getTreeItem(node: ChangesNode): vscode.TreeItem {
    return node;
  }

  getChildren(node?: ChangesNode): ChangesNode[] {
    if (node instanceof ChangesFolderNode) return node.children;
    if (node) return [];
    const root = this.workspaceRoot();
    return root ? buildTree(this.state().listAll(), root) : [];
  }
}

/** Groups the files by folder; folders come first, single-child folder chains are merged. */
function buildTree(all: Map<string, string[]>, root: string): ChangesNode[] {
  const roots: ChangesNode[] = [];
  const folders = new Map<string, ChangesFolderNode>();
  const folderFor = (rel: string): ChangesNode[] => {
    if (!rel) return roots;
    let f = folders.get(rel);
    if (!f) {
      const parts = rel.split('/');
      f = new ChangesFolderNode(rel, parts[parts.length - 1]);
      folders.set(rel, f);
      folderFor(parts.slice(0, -1).join('/')).push(f);
    }
    return f.children;
  };
  for (const [rel, servers] of all) {
    const dir = path.posix.dirname(rel);
    folderFor(dir === '.' ? '' : dir).push(new ChangesFileNode(rel, servers, vscode.Uri.file(path.join(root, ...rel.split('/')))));
  }
  const finish = (nodes: ChangesNode[]) => {
    for (const n of nodes) {
      if (!(n instanceof ChangesFolderNode)) continue;
      while (n.children.length === 1 && n.children[0] instanceof ChangesFolderNode) {
        const child = n.children[0];
        n.label = `${n.label as string}/${child.label as string}`;
        n.rel = child.rel; // actions on the merged node apply to the deepest folder (it holds everything)
        n.id = child.id;
        n.children = child.children;
      }
      finish(n.children);
      n.description = String(n.files().length);
    }
    nodes.sort((a, b) => Number(b instanceof ChangesFolderNode) - Number(a instanceof ChangesFolderNode)
      || String(a.label).localeCompare(String(b.label)));
  };
  finish(roots);
  return roots;
}
