#cloud-config

# SSH is configured via Hetzner ssh_keys resource
disable_root: false

package_update: true
package_upgrade: true

packages:
  - chromium-browser
  - curl
  - git
  - unzip
  - ufw

runcmd:
  # Install Node.js 20 LTS
  - curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  - apt-get install -y nodejs

  # Install Bun
  - curl -fsSL https://bun.sh/install | BUN_INSTALL=/root/.bun bash
  - ln -sf /root/.bun/bin/bun /usr/local/bin/bun
  - ln -sf /root/.bun/bin/bunx /usr/local/bin/bunx

  # Create experiment directory
  - mkdir -p /opt/experiment

  # UFW firewall (SSH only needed for measurement server)
  - ufw default deny incoming
  - ufw default allow outgoing
  - ufw allow 22/tcp
  - ufw --force enable

  # Kernel tuning for network performance
  - echo "net.core.somaxconn = 1024" >> /etc/sysctl.conf
  - echo "net.ipv4.tcp_max_syn_backlog = 2048" >> /etc/sysctl.conf
  - sysctl -p

write_files:
  - path: /etc/environment
    content: |
      CHROME_PATH=/usr/bin/chromium-browser
    append: true
