terraform {
  required_version = ">= 1.0"
  required_providers {
    hcloud = {
      source  = "hetznercloud/hcloud"
      version = "~> 1.45"
    }
  }
}

provider "hcloud" {
  token = var.hcloud_token
}

# SSH Key
resource "hcloud_ssh_key" "experiment" {
  name       = "experiment-ssh-key"
  public_key = file(var.ssh_public_key_path)
}

locals {
  app_server_private_ip         = "10.0.1.2"
  measurement_server_private_ip = "10.0.1.3"
}

# Private network for server-to-server communication
resource "hcloud_network" "experiment" {
  name     = "${var.server_name}-network"
  ip_range = "10.0.0.0/16"
}

resource "hcloud_network_subnet" "experiment" {
  network_id   = hcloud_network.experiment.id
  type         = "cloud"
  network_zone = "eu-central"
  ip_range     = "10.0.1.0/24"
}

# Application server (Nuremberg) — public IP for outgoing traffic only (firewall blocks all incoming)
resource "hcloud_server" "experiment" {
  name        = var.server_name
  server_type = var.server_type
  image       = var.app_server_image
  location    = var.server_location

  ssh_keys = [hcloud_ssh_key.experiment.id]

  public_net {
    ipv4_enabled = true
    ipv6_enabled = false
  }

  # Attach to private network for measurement server communication
  network {
    network_id = hcloud_network.experiment.id
    ip         = local.app_server_private_ip
  }

  user_data = templatefile("${path.module}/cloud-init.yaml.tpl", {})

  labels = {
    project = "rendering-experiment"
    type    = "experiment-server"
  }

  lifecycle {
    prevent_destroy = false
  }

  depends_on = [hcloud_network_subnet.experiment]
}

# Measurement server (Helsinki)
resource "hcloud_server" "measurement" {
  name        = "${var.server_name}-measurement"
  server_type = var.server_type
  image       = var.server_image
  location    = var.measurement_location

  ssh_keys = [hcloud_ssh_key.experiment.id]

  user_data = templatefile("${path.module}/cloud-init-measurement.yaml.tpl", {})

  labels = {
    project = "rendering-experiment"
    type    = "measurement-server"
  }

  lifecycle {
    prevent_destroy = false
  }
}

# Attach measurement server to private network (separate resource for reliable configuration)
resource "hcloud_server_network" "measurement" {
  server_id  = hcloud_server.measurement.id
  network_id = hcloud_network.experiment.id
  ip         = local.measurement_server_private_ip

  depends_on = [hcloud_network_subnet.experiment]
}

# Application server firewall: deny all incoming on public interface.
# Outgoing traffic (Docker image pulls) is unaffected.
# Private network traffic (measurement server → app server) is unaffected by Hetzner firewalls.
resource "hcloud_firewall" "app" {
  name = "${var.server_name}-app-firewall"
  # No rules = deny all incoming public traffic
}

resource "hcloud_firewall_attachment" "app" {
  firewall_id = hcloud_firewall.app.id
  server_ids  = [hcloud_server.experiment.id]
}

# Measurement server firewall: SSH from anywhere
resource "hcloud_firewall" "measurement" {
  name = "${var.server_name}-measurement-firewall"

  rule {
    direction  = "in"
    protocol   = "tcp"
    port       = "22"
    source_ips = ["0.0.0.0/0", "::/0"]
  }
}

resource "hcloud_firewall_attachment" "measurement" {
  firewall_id = hcloud_firewall.measurement.id
  server_ids  = [hcloud_server.measurement.id]
}
