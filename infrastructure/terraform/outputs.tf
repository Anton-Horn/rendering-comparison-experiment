output "server_private_ip" {
  description = "Private IP address of the experiment server"
  value       = local.app_server_private_ip
}

output "server_name" {
  description = "Name of the server"
  value       = hcloud_server.experiment.name
}

output "server_status" {
  description = "Status of the server"
  value       = hcloud_server.experiment.status
}

output "ssh_command" {
  description = "SSH command to connect to application server via jump host"
  value       = "ssh -J root@${hcloud_server.measurement.ipv4_address} root@${local.app_server_private_ip}"
}

# Measurement server outputs
output "measurement_server_ip" {
  description = "Public IP address of the measurement server"
  value       = hcloud_server.measurement.ipv4_address
}

output "measurement_server_ipv6" {
  description = "IPv6 address of the measurement server"
  value       = hcloud_server.measurement.ipv6_address
}

output "measurement_server_name" {
  description = "Name of the measurement server"
  value       = hcloud_server.measurement.name
}

output "measurement_server_status" {
  description = "Status of the measurement server"
  value       = hcloud_server.measurement.status
}

output "measurement_ssh_command" {
  description = "SSH command to connect to measurement server"
  value       = "ssh root@${hcloud_server.measurement.ipv4_address}"
}

output "measurement_server_private_ip" {
  description = "Private IP address of the measurement server"
  value       = local.measurement_server_private_ip
}
