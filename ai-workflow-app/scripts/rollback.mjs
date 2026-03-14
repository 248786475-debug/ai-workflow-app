#!/usr/bin/env node
/**
 * 版本回滚脚本
 * 用法: node scripts/rollback.mjs <版本号>
 * 
 * 示例:
 *   node scripts/rollback.mjs 0.1.0
 */

import { execSync } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = join(__dirname, '..');

const targetVersion = process.argv[2];

if (!targetVersion) {
  console.error('❌ 用法: node scripts/rollback.mjs <版本号>');
  console.error('   示例: node scripts/rollback.mjs 0.1.0');
  process.exit(1);
}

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

function getTags() {
  try {
    const output = execSync('git tag -l', { cwd: rootDir, encoding: 'utf8' });
    return output.trim().split('\n').filter(Boolean);
  } catch {
    return [];
  }
}

function getCurrentBranch() {
  try {
    return execSync('git branch --show-current', { 
      cwd: rootDir, 
      encoding: 'utf8' 
    }).trim();
  } catch {
    return 'unknown';
  }
}

async function main() {
  console.log(colors.yellow('⏪ 开始回滚流程...\n'));

  const tags = getTags();
  const tagName = `v${targetVersion}`;

  // 1. 检查标签是否存在
  if (!tags.includes(tagName)) {
    console.error(colors.red(`❌ 标签 ${tagName} 不存在`));
    console.log(colors.yellow('\n可用的标签:'));
    tags.forEach(tag => console.log(colors.blue(`  - ${tag}`)));
    process.exit(1);
  }

  console.log(colors.yellow(`📋 当前分支: ${getCurrentBranch()}`));
  console.log(colors.yellow(`🎯 回滚目标: ${tagName}\n`));

  // 2. 显示回滚方案
  console.log(colors.yellow('📦 回滚方案选择:'));
  console.log(colors.blue('  1. 软回滚 (推荐) - 创建修复分支，保留历史'));
  console.log(colors.blue('  2. 硬回滚 - 强制重置 main 分支'));
  console.log(colors.blue('  3. 仅查看 - 切换到历史版本查看\n'));

  const readline = await import('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  const choice = await new Promise((resolve) => {
    rl.question(colors.yellow('请选择回滚方案 (1/2/3): '), resolve);
  });

  if (choice === '3') {
    console.log(colors.yellow('\n👀 切换到历史版本查看...'));
    exec(`git checkout ${tagName}`);
    console.log(colors.green('\n✅ 已切换到历史版本'));
    console.log(colors.yellow('\n提示: 使用以下命令返回 main 分支:'));
    console.log(colors.blue('  git checkout main'));
    rl.close();
    return;
  }

  if (choice === '2') {
    console.log(colors.red('\n⚠️  警告: 硬回滚会丢失当前 main 分支的提交历史！'));
    const confirm = await new Promise((resolve) => {
      rl.question(colors.red('确认执行硬回滚? (yes/no): '), resolve);
    });
    
    if (confirm.toLowerCase() !== 'yes') {
      console.log(colors.yellow('❌ 已取消'));
      rl.close();
      return;
    }

    console.log(colors.yellow('\n⏪ 执行硬回滚...'));
    exec('git checkout main');
    exec('git pull origin main');
    exec(`git reset --hard ${tagName}`);
    exec('git push origin main --force');
    console.log(colors.green('\n✅ 硬回滚完成'));
    rl.close();
    return;
  }

  // 方案 1: 软回滚（默认）
  console.log(colors.yellow('\n🩹 执行软回滚...'));
  
  const currentVersion = execSync('node -p "require(\'./package.json\').version"', { 
    cwd: rootDir, 
    encoding: 'utf8' 
  }).trim();
  
  const rollbackVersion = `${targetVersion}-rollback-${Date.now()}`;
  const branchName = `hotfix/rollback-${targetVersion}`;

  console.log(colors.yellow(`\n创建回滚分支: ${branchName}`));
  exec('git checkout main');
  exec('git pull origin main');
  exec(`git checkout -b ${branchName} ${tagName}`);

  console.log(colors.yellow('\n📝 更新版本号...'));
  // 创建一个修复版本号
  const packagePath = join(rootDir, 'package.json');
  const packageJson = JSON.parse(require('fs').readFileSync(packagePath, 'utf8'));
  const rollbackPatchVersion = `${targetVersion}-hotfix`;
  packageJson.version = rollbackPatchVersion;
  require('fs').writeFileSync(packagePath, JSON.stringify(packageJson, null, 2) + '\n');

  exec('git add package.json');
  exec(`git commit -m "chore(rollback): rollback to ${tagName} as ${rollbackPatchVersion}"`);
  exec(`git push origin ${branchName}`);

  console.log(colors.green('\n✅ 软回滚完成！'));
  console.log(colors.yellow('\n📋 后续步骤:'));
  console.log(colors.blue(`  1. 在 GitHub 创建 PR: ${branchName} → main`));
  console.log(colors.blue(`  2. 合并后打标签: git tag -a v${rollbackPatchVersion} -m "Rollback to ${tagName}"`));
  console.log(colors.blue(`  3. 推送标签: git push origin v${rollbackPatchVersion}`));
  
  rl.close();
}

main().catch((error) => {
  console.error(colors.red('\n❌ 回滚失败:'), error.message);
  process.exit(1);
});
