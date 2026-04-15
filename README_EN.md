# Nurse Shift Handoff Standardized Template & Archiver

![npm version](https://img.shields.io/npm/v/nurse-shift-template-archiver)
![license](https://img.shields.io/npm/l/nurse-shift-template-archiver)

**nurse-shift-template-archiver (NSTA)** is a CLI tool for head nurses and on-duty nurses that standardizes nurse shift handoff content using fixed structured fields (bed-patient status-concerns-todo), supports entry, preview, print receipts, searches by patient name/bed number/date, and trend analysis HTML reports to help head nurses understand ward dynamics.

## Core Features

- **Structured Handoff Records**: Fixed field templates (bed-patient status-concerns-todo),告别 free-text messiness
- **Interactive Entry**: CLI guided entry flow, no need to memorize field names
- **Multi-dimensional Search**: Search handoff records by patient name, bed number, date, department, keywords
- **Trend Analysis Reports**: Generate HTML reports with ECharts visualizations to understand ward handoff frequency, patient status distribution, and high-frequency concerns
- **Print Receipts**: Generate A5-sized handoff receipt HTML, ready for printing and posting at the nurse station

## Tech Stack

- Node.js / TypeScript
- Commander.js (CLI framework)
- Chalk (colored output)
- Inquirer.js (interactive entry)
- ECharts (trend visualization)
- EJS (HTML templates)

## Quick Start

```bash
# Install dependencies
npm install

# Build TypeScript
npm run build

# View help
node dist/cli.js --help

# First-time setup: interactive configuration wizard
node dist/cli.js setup

# Add new handoff record
node dist/cli.js add

# List recent handoff records
node dist/cli.js list

# Search handoff records
node dist/cli.js search --patient 张三

# Trend statistical analysis
node dist/cli.js stats --ward 内科

# Generate and print handoff receipt
node dist/cli.js print --id <recordID>
```

## Command Reference

| Command | Description |
|---------|-------------|
| `add` | Add new handoff record (interactive entry) |
| `list` | List handoff records (with pagination and filtering) |
| `search` | Multi-dimensional search (patient name/bed number/keywords) |
| `stats` | Trend statistical analysis (outputs HTML report) |
| `print` | Generate print receipt (HTML/A5) |
| `config` | Configuration management (archive path, etc.) |
| `setup` | First-time setup wizard |
| `batch` | Batch operations (delete/export) |
| `completion` | Generate shell completion scripts (bash/zsh) |

## Project Structure

```
nurse-shift-template-archiver/
├── src/
│   ├── cli/           # CLI command layer
│   ├── models/        # Data models
│   ├── storage/      # JSON archive management
│   ├── search/       # Search engine
│   ├── analytics/    # Trend analysis
│   ├── reports/      # HTML report generation
│   └── import-export/# Import/export
├── templates/         # EJS templates
├── data/             # Archive directory (generated at runtime)
│   └── examples/     # Sample data
├── dist/             # Build output (generated after build)
└── README.md
```

## Data Model

Handoff records contain the following structured fields:

- **Basic Information**: Date, shift (morning/afternoon/night), department, handoff nurse name
- **Patient List**: Bed number, name, gender, age, diagnosis, current status (stable/observe/critical)
- **Key Concerns**: Bed number, patient name, concern type, description, priority
- **Todo Items**: Description, responsible person, deadline, completion status
- **Handoff Summary**: Overall situation brief

## Shell Completion

Supports command completion for Bash and Zsh to enhance the CLI experience.

### Installation

**Bash:**
```bash
# Permanent installation (append to ~/.bashrc)
node dist/cli.js completion bash >> ~/.bashrc
source ~/.bashrc

# Or temporary loading
source <(node dist/cli.js completion bash)
```

**Zsh:**
```bash
# Permanent installation (append to ~/.zshrc)
node dist/cli.js completion zsh >> ~/.zshrc
source ~/.zshrc

# Or temporary loading
source <(node dist/cli.js completion zsh)
```

### Usage

After installing completion, press **Tab** when typing `nsta <command> <argument>` for auto-completion:
- Subcommands: `nsta a<Tab>` → `nsta add`
- Options: `nsta list --<Tab>` → `nsta list --ward --date --shift...`
- Argument values: Auto-completes known parameter values

## Sample Data

The project provides 3 sample handoff records in `data/examples/`, covering internal medicine morning shift, surgery afternoon shift, and ICU night shift, allowing quick feature exploration.

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
