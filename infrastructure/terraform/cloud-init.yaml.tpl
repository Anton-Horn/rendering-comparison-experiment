#cloud-config

# SSH is configured via Hetzner ssh_keys resource
disable_root: false

package_update: true
package_upgrade: true

packages:
  - curl
  - git

runcmd:
  # Configure DNS (Hetzner + Google fallback)
  - mkdir -p /etc/systemd/resolved.conf.d
  - printf '[Resolve]\nDNS=185.12.64.1 185.12.64.2 8.8.8.8\n' > /etc/systemd/resolved.conf.d/dns.conf
  - systemctl restart systemd-resolved
  - mkdir -p /opt/experiment
  - chown -R root:root /opt/experiment
  - echo "net.core.somaxconn = 1024" >> /etc/sysctl.conf
  - echo "net.ipv4.tcp_max_syn_backlog = 2048" >> /etc/sysctl.conf
  - sysctl -p

write_files:
  - path: /etc/docker/daemon.json
    content: |
      {
        "log-driver": "json-file",
        "log-opts": {
          "max-size": "10m",
          "max-file": "3"
        }
      }
    permissions: '0644'
