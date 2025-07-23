#!/bin/bash
# Unix/Linux/macOS Shell 腳本 - 快速建置 Markdown Editor
# 使用方法: ./setup.sh [選項]
# 選項: --win, --mac, --linux, --all

set -e  # 遇到錯誤時退出

# 顏色定義
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
BOLD='\033[1m'
RESET='\033[0m'

# 檢測作業系統
detect_os() {
    case "$(uname -s)" in
        Darwin*)    OS="macOS";;
        Linux*)     OS="Linux";;
        CYGWIN*)    OS="Windows (Cygwin)";;
        MINGW*)     OS="Windows (MinGW)";;
        *)          OS="Unknown";;
    esac
}

# 列印標題
print_header() {
    echo
    echo -e "${CYAN}${BOLD}╔══════════════════════════════════════════════════════════╗${RESET}"
    echo -e "${CYAN}${BOLD}║                  Markdown Editor 快速安裝                 ║${RESET}"
    echo -e "${CYAN}${BOLD}║                      $OS 版本                         ║${RESET}"
    echo -e "${CYAN}${BOLD}╚══════════════════════════════════════════════════════════╝${RESET}"
    echo
}

# 檢查必要工具
check_requirements() {
    echo -e "${BLUE}[檢查] 檢查系統需求...${RESET}"
    
    # 檢查 Node.js
    if command -v node >/dev/null 2>&1; then
        NODE_VERSION=$(node --version)
        echo -e "${GREEN}✓ Node.js $NODE_VERSION${RESET}"
        
        # 檢查版本是否符合需求
        NODE_MAJOR=$(echo $NODE_VERSION | sed 's/v\([0-9]*\).*/\1/')
        if [ "$NODE_MAJOR" -lt 16 ]; then
            echo -e "${RED}✗ 需要 Node.js 16.0.0 或更高版本${RESET}"
            exit 1
        fi
    else
        echo -e "${RED}✗ Node.js 未安裝${RESET}"
        echo "  請從 https://nodejs.org/ 下載並安裝 Node.js"
        exit 1
    fi
    
    # 檢查 npm
    if command -v npm >/dev/null 2>&1; then
        NPM_VERSION=$(npm --version)
        echo -e "${GREEN}✓ npm $NPM_VERSION${RESET}"
    else
        echo -e "${RED}✗ npm 未安裝${RESET}"
        exit 1
    fi
    
    # 檢查 Git
    if command -v git >/dev/null 2>&1; then
        GIT_VERSION=$(git --version)
        echo -e "${GREEN}✓ $GIT_VERSION${RESET}"
    else
        echo -e "${YELLOW}⚠ Git 未安裝 (建議安裝以獲得完整功能)${RESET}"
    fi
    
    # 平台特定檢查
    case "$OS" in
        "macOS")
            if command -v xcode-select >/dev/null 2>&1; then
                if xcode-select -p >/dev/null 2>&1; then
                    echo -e "${GREEN}✓ Xcode Command Line Tools 已安裝${RESET}"
                else
                    echo -e "${YELLOW}⚠ 建議安裝 Xcode Command Line Tools${RESET}"
                    echo "  執行: xcode-select --install"
                fi
            fi
            ;;
        "Linux")
            echo -e "${CYAN}ℹ Linux 平台檢查:${RESET}"
            
            # 檢查必要的套件
            MISSING_PACKAGES=()
            
            if ! dpkg -l | grep -q build-essential 2>/dev/null && ! rpm -q gcc 2>/dev/null; then
                MISSING_PACKAGES+=("build tools")
            fi
            
            if ! dpkg -l | grep -q libnss3-dev 2>/dev/null && ! rpm -q nss-devel 2>/dev/null; then
                MISSING_PACKAGES+=("libnss3-dev")
            fi
            
            if [ ${#MISSING_PACKAGES[@]} -gt 0 ]; then
                echo -e "${YELLOW}⚠ 建議安裝以下套件: ${MISSING_PACKAGES[*]}${RESET}"
                if command -v apt-get >/dev/null 2>&1; then
                    echo "  Ubuntu/Debian: sudo apt-get install build-essential libnss3-dev libatk-bridge2.0-dev"
                elif command -v yum >/dev/null 2>&1; then
                    echo "  CentOS/RHEL: sudo yum groupinstall \"Development Tools\" && sudo yum install nss-devel"
                elif command -v dnf >/dev/null 2>&1; then
                    echo "  Fedora: sudo dnf groupinstall \"Development Tools\" && sudo dnf install nss-devel"
                fi
            else
                echo -e "${GREEN}✓ 系統套件檢查通過${RESET}"
            fi
            ;;
    esac
    
    echo
}

# 主函數
main() {
    detect_os
    print_header
    check_requirements
    
    echo -e "${BLUE}[執行] 啟動快速安裝腳本...${RESET}"
    echo
    
    # 確保 setup.js 可執行
    if [ -f "setup.js" ]; then
        node setup.js "$@"
        
        if [ $? -eq 0 ]; then
            echo
            echo -e "${GREEN}${BOLD}安裝成功完成！${RESET}"
            echo
            
            # 詢問是否開啟結果資料夾
            if [ -d "dist" ]; then
                echo -n "是否要開啟建置結果資料夾？(Y/n): "
                read -r OPEN_FOLDER
                case "$OPEN_FOLDER" in
                    [Yy]*|"")
                        case "$OS" in
                            "macOS")
                                open dist
                                ;;
                            "Linux")
                                if command -v xdg-open >/dev/null 2>&1; then
                                    xdg-open dist
                                elif command -v nautilus >/dev/null 2>&1; then
                                    nautilus dist
                                else
                                    echo -e "${CYAN}建置結果位於: $(pwd)/dist${RESET}"
                                fi
                                ;;
                            *)
                                echo -e "${CYAN}建置結果位於: $(pwd)/dist${RESET}"
                                ;;
                        esac
                        ;;
                esac
            fi
        else
            echo
            echo -e "${RED}安裝失敗！${RESET}"
            exit 1
        fi
    else
        echo -e "${RED}✗ setup.js 檔案未找到${RESET}"
        echo "  請確保在專案根目錄執行此腳本"
        exit 1
    fi
}

# 檢查是否以 root 身份執行 (通常不建議)
if [ "$EUID" -eq 0 ]; then
    echo -e "${YELLOW}⚠ 警告: 不建議以 root 身份執行此腳本${RESET}"
    echo -n "確定要繼續嗎？(y/N): "
    read -r CONTINUE
    case "$CONTINUE" in
        [Yy]*)
            ;;
        *)
            echo "已取消"
            exit 0
            ;;
    esac
fi

# 執行主函數
main "$@"