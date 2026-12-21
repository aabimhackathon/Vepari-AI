terraform {
  required_version = ">= 1.9.0"
}

variable "aws_region" {
  type        = string
  description = "Primary Indian cloud deployment region (ap-south-1)"
  default     = "ap-south-1"
}

variable "gcp_region" {
  type        = string
  description = "Primary GCP Vertex AI region (asia-south1 Mumbai)"
  default     = "asia-south1"
}

variable "environment" {
  type        = string
  description = "Deployment environment identifier (staging | production)"
  default     = "staging"
}
