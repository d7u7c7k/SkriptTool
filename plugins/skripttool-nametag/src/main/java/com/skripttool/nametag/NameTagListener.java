package com.skripttool.nametag;

import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerChangedWorldEvent;
import org.bukkit.event.player.PlayerJoinEvent;
import org.bukkit.event.player.PlayerQuitEvent;

/** 접속·퇴장·월드 이동 때 이름표 표시 엔티티를 정리합니다. */
public final class NameTagListener implements Listener {

    private final SkriptNameTagPlugin plugin;

    public NameTagListener(SkriptNameTagPlugin plugin) {
        this.plugin = plugin;
    }

    @EventHandler(priority = EventPriority.MONITOR)
    public void onJoin(PlayerJoinEvent event) {
        plugin.getNameTagManager().handleJoin(event.getPlayer());
    }

    @EventHandler(priority = EventPriority.MONITOR)
    public void onQuit(PlayerQuitEvent event) {
        plugin.getNameTagManager().handleQuit(event.getPlayer());
    }

    @EventHandler(priority = EventPriority.MONITOR)
    public void onChangedWorld(PlayerChangedWorldEvent event) {
        // 월드가 바뀌면 이전 월드의 표시 엔티티가 사라지므로 다음 틱에 다시 그립니다.
        plugin.getNameTagManager().handleJoin(event.getPlayer());
    }
}
