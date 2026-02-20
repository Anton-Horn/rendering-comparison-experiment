variable "hcloud_token" {
  description = "Hetzner Cloud API token"
  type        = string
  sensitive   = true
}

variable "server_name" {
  description = "Name of the Hetzner Cloud server"
  type        = string
  default     = "experiment-server"
}

variable "server_type" {
  description = "Hetzner server type (dedicated vCPU recommended)"
  type        = string
  default     = "cpx21"
}

variable "server_image" {
  description = "Operating system image for measurement server"
  type        = string
  default     = "ubuntu-24.04"
}

variable "app_server_image" {
  description = "Operating system image for application server (with Docker pre-installed)"
  type        = string
  default     = "docker-ce"
}

variable "server_location" {
  description = "Hetzner datacenter location for application server"
  type        = string
  default     = "nbg1"
}

variable "measurement_location" {
  description = "Hetzner datacenter location for measurement server"
  type        = string
  default     = "hel1"  # Helsinki - separate from app server for realistic network latency
}

variable "ssh_public_key_path" {
  description = "Path to SSH public key for server access"
  type        = string
  default     = "~/.ssh/id_rsa.pub"
}

variable "allowed_ssh_ips" {
  description = "List of IPs allowed to SSH (restrict for security)"
  type        = list(string)
  default     = ["0.0.0.0/0"]
}
