#!/bin/bash
# generate-completion.sh - 生成护理交班存档工具的 Shell 补全脚本

set -e

PROG_NAME="nsta"
BIN_PATH="${BIN_PATH:-./dist/cli.js}"

# 获取当前 shell
detect_shell() {
    if [ -n "$ZSH_VERSION" ]; then
        echo "zsh"
    elif [ -n "$BASH_VERSION" ]; then
        echo "bash"
    else
        echo "unknown"
    fi
}

# 生成 Bash 补全脚本
generate_bash_completion() {
    cat << 'EOF'
# bash completion for nsta (护理交班存档工具)
# 安装方法: nsta completion bash >> ~/.bashrc 或 source <(nsta completion bash)

_nsta_completion() {
    local cur prev opts
    COMPREPLY=()
    cur="${COMP_WORDS[COMP_CWORD]}"
    prev="${COMP_WORDS[COMP_CWORD-1]}"

    # 主命令
    opts="add list search stats print config setup batch help"

    # 全局选项
    global_opts="-v --verbose -q --quiet --version --help"

    # 子命令选项
    case "${prev}" in
        add)
            opts=""
            ;;
        list)
            opts="--ward --date --shift --limit --offset --help"
            ;;
        search)
            opts="--patient --bed --keyword --date --ward --shift --help"
            ;;
        stats)
            opts="--ward --start-date --end-date --output --open --help"
            ;;
        print)
            opts="--id --ward --date --shift --open --help"
            ;;
        config)
            opts="--show --set --reset --wizard --check --check-integrity --help"
            ;;
        setup)
            opts="--help"
            ;;
        batch)
            opts="delete export --help"
            ;;
        help)
            opts="${opts}"
            ;;
        *)
            opts="${opts} ${global_opts}"
            ;;
    esac

    # 补全逻辑
    if [[ ${cur} == -* ]] ; then
        COMPREPLY=( $(compgen -W "${opts}" -- ${cur}) )
        return 0
    fi

    # 子命令补全
    if [[ ${prev} == "nsta" ]] || [[ ${prev} == "help" ]]; then
        COMPREPLY=( $(compgen -W "${opts}" -- ${cur}) )
        return 0
    fi

    # 对于需要路径的参数
    case "${prev}" in
        --ward|--date|--shift|--patient|--bed|--keyword|--start-date|--end-date|--output)
            return 0
            ;;
    esac

    COMPREPLY=( $(compgen -W "${opts}" -- ${cur}) )
    return 0
}

# 注册补全函数
complete -F _nsta_completion nsta
EOF
}

# 生成 Zsh 补全脚本
generate_zsh_completion() {
    cat << 'EOF'
#compdef nsta
# zsh completion for nsta (护理交班存档工具)
# 安装方法: nsta completion zsh >> ~/.zshrc 或 source <(nsta completion zsh)

_nsta() {
    local -a commands
    commands=(
        'add:新增交班记录'
        'list:查看记录列表'
        'search:搜索记录'
        'stats:统计分析'
        'print:打印回执'
        'config:系统配置'
        'setup:首次设置'
        'batch:批量操作'
        'help:显示帮助'
    )

    local -a global_opts
    global_opts=(
        '(-v --verbose)'{-v,--verbose}'[显示详细输出]'
        '(-q --quiet)'{-q,--quiet}'[静默模式]'
        '(--version)'--version'[显示版本]'
        '(--help)'--help'[显示帮助]'
    )

    local -a add_opts
    add_opts=()

    local -a list_opts
    list_opts=(
        '--ward[科室名称]'
        '--date[日期]'
        '--shift[班次]'
        '--limit[显示条数]'
        '--offset[偏移量]'
    )

    local -a search_opts
    search_opts=(
        '--patient[患者姓名]'
        '--bed[床位号]'
        '--keyword[关键词]'
        '--date[日期]'
        '--ward[科室]'
        '--shift[班次]'
    )

    local -a stats_opts
    stats_opts=(
        '--ward[科室]'
        '--start-date[开始日期]'
        '--end-date[结束日期]'
        '--output[输出文件]'
        '--open[打开报告]'
    )

    local -a print_opts
    print_opts=(
        '--id[记录ID]'
        '--ward[科室]'
        '--date[日期]'
        '--shift[班次]'
        '--open[浏览器预览]'
    )

    local -a config_opts
    config_opts=(
        '--show[显示配置]'
        '--set[设置配置]'
        '--reset[重置配置]'
        '--wizard[配置向导]'
        '--check[检查完整性]'
        '--check-integrity[数据完整性]'
    )

    local -a setup_opts
    setup_opts=()

    local -a batch_opts
    batch_opts=(
        'delete:批量删除'
        'export:批量导出'
    )

    _arguments -s \
        "${global_opts[@]}" \
        '1:命令:->command' \
        '*::参数:->args'

    case "$state" in
        command)
            _describe '命令' commands
            ;;
        args)
            case "$words[1]" in
                add)
                    _arguments -s "${add_opts[@]}"
                    ;;
                list)
                    _arguments -s "${list_opts[@]}"
                    ;;
                search)
                    _arguments -s "${search_opts[@]}"
                    ;;
                stats)
                    _arguments -s "${stats_opts[@]}"
                    ;;
                print)
                    _arguments -s "${print_opts[@]}"
                    ;;
                config)
                    _arguments -s "${config_opts[@]}"
                    ;;
                setup)
                    _arguments -s "${setup_opts[@]}"
                    ;;
                batch)
                    _describe '批量操作' batch_opts
                    ;;
                help)
                    _describe '命令' commands
                    ;;
            esac
            ;;
    esac
}

_nsta "$@"
EOF
}

# 主逻辑
main() {
    local shell="${1:-}"

    if [ -z "$shell" ]; then
        shell=$(detect_shell)
    fi

    case "$shell" in
        bash)
            generate_bash_completion
            ;;
        zsh)
            generate_zsh_completion
            ;;
        all)
            echo "# ===== Bash 补全 ====="
            generate_bash_completion
            echo ""
            echo "# ===== Zsh 补全 ====="
            generate_zsh_completion
            ;;
        *)
            echo "用法: $0 [bash|zsh|all]" >&2
            echo "" >&2
            echo "参数:" >&2
            echo "  bash  - 生成 Bash 补全脚本" >&2
            echo "  zsh   - 生成 Zsh 补全脚本" >&2
            echo "  all   - 同时生成 Bash 和 Zsh 补全脚本" >&2
            echo "" >&2
            echo "示例:" >&2
            echo "  $0 bash >> ~/.bashrc        # 安装 Bash 补全" >&2
            echo "  $0 zsh >> ~/.zshrc          # 安装 Zsh 补全" >&2
            exit 1
            ;;
    esac
}

main "$@"