#!/usr/bin/env node
/**
 * 版本发布脚本
 * 用法: node scripts/release.mjs [patch|minor|major]
 * 
 * 示例:
 *   node scripts/release.mjs patch   # 0.1.0 -> 0.1.1 (修复)
 *   node scripts/release.mjs minor   # 0.1.0 -> 0.2.0 (功能)
 *   node scripts/release.mjs major   # 0.1.0 -> 1.0.0 (重大)
 */

import { execSync } from 'child_process';
import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = join(__dirname, '..');

const versionType = process.argv[2] || 'patch';

if (!['patch', 'minor', 'major'].includes(versionType)) {
  console.error('❌ 用法: node scripts/release.mjs [patch|minor|major]');
  process.exit(1);
}

// 颜色输出
const colors = {
  green: (text) => `\x1b[32m${text}\x1b[0m`,
  yellow: (text) => `\x1b[33m${text}\x1b[0m`,
  red: (text) => `\x1b[31m${text}\x1b[0m`,
  blue: (text) => `\x1b[34m${text}\x1b[0m`,
};

function exec(command, options = {}) {
  console.log(colors.blue(`$ ${command}`));
  try {
    return execSync(command, { 
      cwd: rootDir, 
      stdio: options.silent ? 'pipe' : 'inherit',
      ...options 
    });
  } catch (error) {
    console.error(colors.red(`❌ 命令执行失败: ${command}`));
    throw error;
  }
}

function getCurrentVersion() {
  const packageJson = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8'));
  return packageJson.version;
}

function bumpVersion(version, type) {
  const parts = version.split('.').map(Number);
  if (type === 'major') {
    parts[0]++;
    parts[1] = 0;
    parts[2] = 0;
  } else if (type === 'minor') {
    parts[1]++;
    parts[2] = 0;
  } else {
    parts[2]++;
  }
  return parts.join('.');
}

function updatePackageVersion(newVersion) {
  const packagePath = join(rootDir, 'package.json');
  const packageJson = JSON.parse(readFileSync(packagePath, 'utf8'));
  packageJson.version = newVersion;
  writeFileSync(packagePath, JSON.stringify(packageJson, null, 2) + '\n');
  console.log(colors.green(`✅ package.json 已更新至 ${newVersion}`));
}

function updateChangelog(newVersion, prevVersion) {
  const changelogPath = join(rootDir, 'CHANGELOG.md');
  const today = new Date().toISOString().split('T')[0];
  
  const newEntry = `## [${newVersion}] - ${today}

### 变更
- 版本升级: ${prevVersion} → ${newVersion}

`;

  try {
    let content = readFileSync(changelogPath, 'utf8');
    // 在 # Changelog 后插入新版本
    content = content.replace(
      '# Changelog\n\n',
      '# Changelog\n\n' + newEntry
    );
    writeFileSync(changelogPath, content);
    console.log(colors.green(`✅ CHANGELOG.md 已更新`));
  } catch {
    // 如果文件不存在，创建新文件
    writeFileSync(changelogPath, `# Changelog\n\n${newEntry}`);
    console.log(colors.green(`✅ CHANGELOG.md 已创建`));
  }
}

async function main() {
  console.log(colors.yellow('🚀 开始发布流程...\n'));

  // 1. 检查 Git 状态
  console.log(colors.yellow('📋 检查 Git 状态...'));
  try {
    exec('git diff-index --quiet HEAD --', { silent: true });
  } catch {
    console.error(colors.red('❌ 有未提交的更改，请先提交或暂存'));
    process.exit(1);
  }

  // 2. 获取当前版本
  const currentVersion = getCurrentVersion();
  const newVersion = bumpVersion(currentVersion, versionType);
  
  console.log(colors.yellow(`\n📦 版本升级: ${currentVersion} → ${newVersion}\n`));

  // 3. 确认发布
  if (!process.env.CI) {
    const readline = await import('readline');
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
    
    const answer = await new Promise((resolve) => {
      rl.question(colors.yellow(`确认发布 ${newVersion}? (y/N): `), resolve);
    });
    rl.close();
    
    if (answer.toLowerCase() !== 'y') {
      console.log(colors.red('❌ 已取消'));
      process.exit(0);
    }
  }

  // 4. 创建发布分支
  const branchName = `release/v${newVersion}`;
  console.log(colors.yellow(`\n🌿 创建发布分支: ${branchName}`));
  exec('git checkout develop 2>/dev/null || git checkout -b develop');
  exec('git pull origin develop 2>/dev/null || true');
  exec(`git checkout -b ${branchName}`);

  // 5. 更新版本号
  console.log(colors.yellow('\n📝 更新版本号...'));
  updatePackageVersion(newVersion);
  updateChangelog(newVersion, currentVersion);

  // 6. 提交更改
  console.log(colors.yellow('\n💾 提交更改...'));
  exec('git add package.json CHANGELOG.md');
  exec(`git commit -m "chore(release): bump version to ${newVersion}"`);
  exec(`git push origin ${branchName}`);

  // 7. 提示后续操作
  console.log(colors.green('\n✅ 发布分支已创建并推送！'));
  console.log(colors.yellow('\n📋 后续步骤:'));
  console.log(colors.blue(`  1. 在 GitHub 创建 PR: ${branchName} → main`));
  console.log(colors.blue(`  2. PR 合并后，运行: git checkout main && git pull`));
  console.log(colors.blue(`  3. 打标签: git tag -a v${newVersion} -m "Release v${newVersion}"`));
  console.log(colors.blue(`  4. 推送标签: git push origin v${newVersion}`));
  console.log(colors.blue(`  5. 在 GitHub 创建 Release`));
  console.log(colors.yellow('\n🎯 快速命令:'));
  console.log(colors.blue(`  git checkout main && git pull && git tag -a v${newVersion} -m "Release v${newVersion}" && git push origin v${newVersion}`));
}

main().catch((error) => {
  console.error(colors.red('\n❌ 发布失败:'), error.message);
  process.exit(1);
});
