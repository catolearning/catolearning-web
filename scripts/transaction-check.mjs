// Finds code that uses the shared `prisma` client inside a transaction's callback, directly or through
// any function it calls. Such a query waits for the transaction to end (src/server/transactionQueue.ts)
// while the transaction waits for it, so it must use the callback's `tx`. Printed as file:line.

import path from 'node:path';
import ts from 'typescript';

export function sharedClientInTransactions(root) {
  const config = ts.parseJsonConfigFileContent(ts.readConfigFile(path.join(root, 'tsconfig.json'), ts.sys.readFile).config, ts.sys, root);
  const program = ts.createProgram(config.fileNames, { ...config.options, noEmit: true });
  const checker = program.getTypeChecker();
  const where = (node) => {
    const file = node.getSourceFile();
    return `${path.relative(root, file.fileName)}:${file.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;
  };
  const target = (node) => {
    let symbol = checker.getSymbolAtLocation(node);
    if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
    return symbol?.declarations?.[0];
  };
  const isOurs = (node) => node && !node.getSourceFile().fileName.includes('node_modules') && !node.getSourceFile().fileName.includes('/generated/');
  const isSharedClient = (declaration) => declaration && ts.isVariableDeclaration(declaration) && declaration.name.getText() === 'prisma' && declaration.getSourceFile().fileName.endsWith('/src/server/db.ts');

  const seen = new Map();
  /** Where the shared client is used by this code or anything of ours it mentions. */
  function uses(node) {
    if (seen.has(node)) return seen.get(node);
    const found = new Set();
    seen.set(node, found);
    const visit = (child) => {
      if (ts.isTypeNode(child)) return;
      if (ts.isIdentifier(child)) {
        const declaration = target(child);
        if (isSharedClient(declaration)) found.add(where(child));
        else if (isOurs(declaration) && declaration !== node && (ts.isFunctionLike(declaration) || (ts.isVariableDeclaration(declaration) && declaration.initializer && declaration.parent.parent.parent.kind === ts.SyntaxKind.SourceFile)))
          for (const place of uses(declaration)) found.add(place);
      }
      ts.forEachChild(child, visit);
    };
    ts.forEachChild(node, visit);
    return found;
  }

  const problems = [];
  let transactions = 0;
  for (const file of program.getSourceFiles()) {
    if (file.isDeclarationFile || !file.fileName.startsWith(path.join(root, 'src')) || file.fileName.includes('/generated/')) continue;
    const visit = (node) => {
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === '$transaction' && ts.isFunctionLike(node.arguments[0])) {
        transactions += 1;
        for (const place of uses(node.arguments[0])) problems.push({ transaction: where(node), place });
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
  }
  return { transactions, problems };
}
