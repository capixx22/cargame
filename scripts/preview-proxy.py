#!/usr/bin/env python3
"""Transparent TCP relay used by the preview.

Some sandboxes keep dead IPv6 listeners on port 3000, so the dev server can
never bind it. Vite runs on an unused port instead and this relay accepts on
IPv4 port 3000 and forwards bytes both ways (HTTP and HMR websockets).
"""
import socket
import sys
import threading

LISTEN_PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 3000
UPSTREAM_PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 3011


def pump(src, dst):
    try:
        while True:
            chunk = src.recv(65536)
            if not chunk:
                break
            dst.sendall(chunk)
    except OSError:
        pass
    finally:
        for s in (src, dst):
            try:
                s.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass


def handle(client):
    try:
        upstream = socket.create_connection(("127.0.0.1", UPSTREAM_PORT), timeout=10)
    except OSError:
        client.close()
        return
    upstream.settimeout(None)
    threading.Thread(target=pump, args=(client, upstream), daemon=True).start()
    threading.Thread(target=pump, args=(upstream, client), daemon=True).start()


def main():
    # Explicit AF_INET keeps this off the broken IPv6 wildcard listeners.
    server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    server.bind(("0.0.0.0", LISTEN_PORT))
    server.listen(128)
    print(f"relay 0.0.0.0:{LISTEN_PORT} -> 127.0.0.1:{UPSTREAM_PORT}", flush=True)
    while True:
        client, _ = server.accept()
        client.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        handle(client)


if __name__ == "__main__":
    main()
