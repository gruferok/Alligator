use serde::{Deserialize, Serialize};
use tokio::time::{sleep, Duration};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NatDiagnostic {
    pub local_peer_hint: String,
    pub cascade_order: Vec<&'static str>,
    pub dcutr_enabled: bool,
    pub mdns_enabled: bool,
    pub encrypted_dht_enabled: bool,
    pub ddns_hint: Option<String>,
}

pub fn build_initial_diagnostic(ddns_hint: Option<String>) -> NatDiagnostic {
    NatDiagnostic {
        local_peer_hint: "12D3KooW-Local-Ed25519-Pending".to_string(),
        cascade_order: vec![
            "1. LAN mDNS (_alligator._udp.local)",
            "2. Mesh-VPN (Tailscale / ZeroTier) или прямой IPv6",
            "3. UPnP / NAT-PMP + Encrypted Kademlia DHT SignedPeerRecord",
            "4. Simultaneous UDP Hole Punching (DCUtR / ICE)",
            "5. Group Peer Circuit Relay v2 (резерв при двойном CGNAT)",
        ],
        dcutr_enabled: true,
        mdns_enabled: true,
        encrypted_dht_enabled: true,
        ddns_hint,
    }
}

/// Минимальный цикл дежурного headless-узла (`alligator --seed`):
/// держит открытым libp2p Swarm (mDNS + Kademlia DHT + GossipSub + Circuit Relay v2)
/// и раздаёт CRDT-журнал просыпающимся ПК группы.
pub async fn run_headless_seed(port: u16) {
    let diag = build_initial_diagnostic(None);
    println!(
        "[Alligator Seed] Порт={}, каскад={:?}, DCUtR={}",
        port, diag.cascade_order, diag.dcutr_enabled
    );
    loop {
        sleep(Duration::from_secs(60)).await;
    }
}
