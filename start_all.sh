#!/bin/bash
# Start backend (server) and frontend (client) together.
# Ctrl+C cleanly kills both. Works from any directory.
# Compatible with macOS default bash 3.2.

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

SERVER_PORT="${SERVER_PORT:-5001}"
CLIENT_PORT="${CLIENT_PORT:-5173}"
SERVER_URL="http://localhost:${SERVER_PORT}"
CLIENT_URL="http://localhost:${CLIENT_PORT}"
DEV_LOGIN_URL="${CLIENT_URL}/dev-login"

# ANSI color codes
if [[ -t 1 ]]; then
  C_RESET=$'\033[0m'; C_BOLD=$'\033[1m'
  C_GREEN=$'\033[32m'; C_CYAN=$'\033[36m'
  C_YELLOW=$'\033[33m'; C_DIM=$'\033[2m'
else
  C_RESET=""; C_BOLD=""; C_GREEN=""; C_CYAN=""; C_YELLOW=""; C_DIM=""
fi

prefix() { echo "${C_DIM}[start_all]${C_RESET} $*"; }

# Send TERM to the entire process group (works because we use set -m below).
kill_pg() {
  local pid="$1"
  if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
    kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null || true
  fi
}

cleanup() {
  echo ""
  prefix "Shutting down..."
  kill_pg "${READY_PID:-}"
  kill_pg "${SERVER_PID:-}"
  kill_pg "${CLIENT_PID:-}"
  # Give them a moment, then SIGKILL anything stubborn
  sleep 1
  for pid_var in READY_PID SERVER_PID CLIENT_PID; do
    pid="${!pid_var:-}"
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      kill -KILL -- "-$pid" 2>/dev/null || kill -KILL "$pid" 2>/dev/null || true
    fi
  done
  wait 2>/dev/null || true
  prefix "Bye."
}

trap cleanup EXIT INT TERM

# Kill any stale processes occupying our ports (from previous failed runs)
free_port() {
  local port="$1"
  local pids
  pids=$(lsof -ti tcp:"$port" 2>/dev/null || true)
  if [[ -n "$pids" ]]; then
    prefix "${C_YELLOW}Port ${port} is busy. Killing stale PIDs: ${pids}${C_RESET}"
    echo "$pids" | xargs kill -KILL 2>/dev/null || true
    sleep 1
  fi
}

free_port "$SERVER_PORT"
free_port "$CLIENT_PORT"

wait_for_url() {
  local url="$1" label="$2"
  local max_attempts=90 attempt=0
  while (( attempt < max_attempts )); do
    if curl -sSf -o /dev/null --max-time 2 "$url" 2>/dev/null; then
      prefix "${C_GREEN}✓${C_RESET} ${label} ready (${url})"
      return 0
    fi
    sleep 1
    attempt=$((attempt + 1))
  done
  prefix "${C_YELLOW}✗${C_RESET} ${label} did not respond within ${max_attempts}s (${url})"
  return 1
}

print_ready_banner() {
  prefix "Polling for service readiness..."
  local server_ok=0 client_ok=0
  wait_for_url "${SERVER_URL}/api/test" "Backend " && server_ok=1
  wait_for_url "${CLIENT_URL}"          "Frontend" && client_ok=1

  echo ""
  if (( server_ok == 1 && client_ok == 1 )); then
    echo "${C_GREEN}${C_BOLD}================================================================${C_RESET}"
    echo "${C_GREEN}${C_BOLD}  ✓ All services are ready!${C_RESET}"
    echo ""
    echo "  Frontend     : ${C_CYAN}${CLIENT_URL}${C_RESET}"
    echo "  Backend API  : ${C_CYAN}${SERVER_URL}${C_RESET}"
    echo "  Mock Login   : ${C_CYAN}${C_BOLD}${DEV_LOGIN_URL}${C_RESET}    ${C_DIM}<-- Cmd+Click${C_RESET}"
    echo ""
    echo "  Press ${C_BOLD}Ctrl+C${C_RESET} to stop both."
    echo "${C_GREEN}${C_BOLD}================================================================${C_RESET}"
    echo ""
  else
    echo "${C_YELLOW}${C_BOLD}================================================================${C_RESET}"
    echo "${C_YELLOW}${C_BOLD}  ⚠ Some services failed to come up. Check logs above.${C_RESET}"
    echo "${C_YELLOW}${C_BOLD}================================================================${C_RESET}"
    echo ""
  fi
}

# Enable monitor mode so each background job becomes its own process group.
# This lets cleanup() kill not just the subshell but its npm/ts-node-dev/vite children.
set -m

prefix "Starting ${C_BOLD}backend${C_RESET} on port ${SERVER_PORT}..."
(cd "$SCRIPT_DIR/server" && exec npm run dev) &
SERVER_PID=$!

prefix "Starting ${C_BOLD}frontend${C_RESET} on port ${CLIENT_PORT}..."
(cd "$SCRIPT_DIR/client" && exec npm run dev) &
CLIENT_PID=$!

set +m

prefix "Server PID=${SERVER_PID}  Client PID=${CLIENT_PID}"

print_ready_banner &
READY_PID=$!

# bash 3.2-compatible "wait until either dies" loop (avoids `wait -n`).
while kill -0 "$SERVER_PID" 2>/dev/null && kill -0 "$CLIENT_PID" 2>/dev/null; do
  sleep 1
done

prefix "${C_YELLOW}One of the services exited. Tearing down...${C_RESET}"
