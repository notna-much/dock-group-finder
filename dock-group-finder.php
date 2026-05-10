<?php
/*
Plugin Name: Dock Group Finder
Description: Sync Toontown Rewritten Toons via Local API and power a real-time group finder.
Version: 1.3
Author: Sir Spiff & DockCrew
*/

if (!defined('ABSPATH')) exit;

/* =========================
   GROUP TYPES
========================= */
function dgf_group_types() {
    return [
        'vp' => 'VP Group',
        'cfo' => 'CFO Group',
        'cj' => 'CJ Group',
        'ceo' => 'CEO Group',
        'building' => 'Building Run',
        'building_marathon' => 'Building Marathon',
        'factory' => 'Factory Run',
        'mint' => 'Mint Run',
        'da_office' => 'DA Office',
        'field_office' => 'Field Office',
        'field_office_4' => '4 Star Field Office',
        'beanfest' => 'Beanfest',
        'doodle_training' => 'Doodle Training',
        'fishing' => 'Fishing Group',
        'trolley' => 'Trolley Games',
        'gardening' => 'Gardening Group',
        'toontask' => 'Toontask Group',
        'racing' => 'Cart Racing',
        'golfing' => 'Golfing Group',
        'chip_dale_golf' => 'Chip & Dale Golfing',
        'cog_golf' => 'Cog Golf Course',
        'table_games' => 'Table Games',
        'task_force' => 'Task Force Group'
    ];
}

/* =========================
   DEFAULT MAX MEMBERS
========================= */
function dgf_default_group_size($type) {
    $map = [
        'vp' => 8,
        'cfo' => 8,
        'cj' => 8,
        'ceo' => 8,
        'factory' => 4,
        'mint' => 4,
        'da_office' => 4,
        'field_office' => 4,
        'field_office_4' => 4,
        'building' => 4,
        'building_marathon' => 4,
        'beanfest' => 20,
        'doodle_training' => 8,
        'fishing' => 8,
        'trolley' => 4,
        'gardening' => 8,
        'toontask' => 4,
        'racing' => 4,
        'golfing' => 4,
        'chip_dale_golf' => 4,
        'cog_golf' => 4,
        'table_games' => 8,
        'task_force' => 8
    ];

    return isset($map[$type]) ? $map[$type] : 4;
}

/* =========================
   ENQUEUE
========================= */
add_action('wp_enqueue_scripts', function() {
    wp_enqueue_script(
        'toonsync-js',
        plugin_dir_url(__FILE__) . 'toonsync.js',
        ['jquery'],
        '1.3',
        true
    );

    wp_enqueue_style(
        'dock-group-style',
        plugin_dir_url(__FILE__) . 'style.css',
        [],
        '1.3'
    );

    wp_localize_script('toonsync-js', 'ToonSync', [
        'ajax_url' => admin_url('admin-ajax.php'),
        'nonce' => wp_create_nonce('toonsync_nonce'),
        'group_types' => dgf_group_types()
    ]);
});

/* =========================
   SHORTCODE UI
========================= */
add_shortcode('toonsync_ui', function() {
    $group_types = dgf_group_types();

    ob_start(); ?>
    <div id="toonsync-container">

        <h2>🎭 Dock Group Finder</h2>

        <div class="dgf-toolbar">
            <button id="toonsync-btn">Sync My Toons</button>
            <div id="toonsync-status"></div>
        </div>

        <div class="dgf-panel">
            <h3>Your Toons</h3>
            <label for="active-toon-select"><strong>Active Toon</strong></label>
            <select id="active-toon-select">
                <option value="0">No synced Toons yet</option>
            </select>
            <div id="toons-list"></div>
        </div>

        <div class="dgf-panel">
            <h3>Find Groups</h3>
            <div class="dgf-filters">
                <div class="dgf-filter-row">
                    <label>Search</label>
                    <input type="text" id="filter-search" placeholder="Search title, district, zone..." />
                </div>

                <div class="dgf-filter-row">
                    <label>Show only type</label>
                    <select id="filter-type">
                        <option value="">All group types</option>
                        <?php foreach ($group_types as $slug => $label): ?>
                            <option value="<?php echo esc_attr($slug); ?>"><?php echo esc_html($label); ?></option>
                        <?php endforeach; ?>
                    </select>
                </div>

                <div class="dgf-filter-row">
                    <label>Hide type</label>
                    <select id="filter-hide-type">
                        <option value="">Hide none</option>
                        <?php foreach ($group_types as $slug => $label): ?>
                            <option value="<?php echo esc_attr($slug); ?>"><?php echo esc_html($label); ?></option>
                        <?php endforeach; ?>
                    </select>
                </div>

                <div class="dgf-filter-row">
                    <label>District</label>
                    <input type="text" id="filter-district" placeholder="Zapwood, Splashport..." />
                </div>

                <div class="dgf-filter-row">
                    <label>Area / Zone</label>
                    <input type="text" id="filter-zone" placeholder="Sellbot HQ, Silly Street..." />
                </div>

                <div class="dgf-filter-row">
                    <label>Sort</label>
                    <select id="filter-sort">
                        <option value="newest">Newest first</option>
                        <option value="oldest">Oldest first</option>
                        <option value="members_desc">Most members</option>
                        <option value="members_asc">Fewest members</option>
                    </select>
                </div>

                <div class="dgf-filter-row dgf-checks">
                    <label><input type="checkbox" id="filter-hide-full" /> Hide full groups</label>
                    <label><input type="checkbox" id="filter-only-eligible" /> Show only eligible</label>
                </div>
            </div>

            <div id="group-list"></div>
        </div>

        <div class="dgf-panel">
            <h3>Start a Group</h3>
            <form id="create-group-form">
                <div class="dgf-filter-row">
                    <label>Group Type</label>
                    <select id="create-group-type" name="group_type" required>
                        <?php foreach ($group_types as $slug => $label): ?>
                            <option value="<?php echo esc_attr($slug); ?>"><?php echo esc_html($label); ?></option>
                        <?php endforeach; ?>
                    </select>
                </div>

                <div class="dgf-filter-row">
                    <label>Group Title</label>
                    <input type="text" id="create-group-title" name="group_title" placeholder="Optional custom title" />
                </div>

                <div class="dgf-filter-row">
                    <label>District</label>
                    <input type="text" id="create-group-district" name="district" placeholder="Auto-filled from ToonSync" />
                </div>

                <div class="dgf-filter-row">
                    <label>Neighborhood</label>
                    <input type="text" id="create-group-neighborhood" name="neighborhood" placeholder="Auto-filled from ToonSync" />
                </div>

                <div class="dgf-filter-row">
                    <label>Zone / Area</label>
                    <input type="text" id="create-group-zone" name="zone" placeholder="Auto-filled from ToonSync" />
                </div>

                <div class="dgf-filter-row">
                    <label>Minimum Laff</label>
                    <input type="number" id="create-group-laff" name="laff" min="1" placeholder="Auto-filled from ToonSync" />
                </div>

                <div class="dgf-filter-row">
                    <label>Max Members</label>
                    <input type="number" id="create-group-max-members" name="max_members" min="1" max="50" />
                </div>

                <div class="dgf-filter-row">
                    <label>Notes</label>
                    <textarea id="create-group-notes" name="notes" rows="4" placeholder="Sound preferred, no shopping, training run, etc."></textarea>
                </div>

                <button type="submit" id="create-group-submit">Create Group</button>
            </form>
            <div id="create-group-status"></div>
        </div>

    </div>
    <?php
    return ob_get_clean();
});

/* =========================
   SAVE TOON DATA
========================= */
add_action('wp_ajax_toonsync_save', function() {
    check_ajax_referer('toonsync_nonce', 'nonce');

    if (!is_user_logged_in()) {
        wp_send_json_error('You must be logged in.');
    }

    $raw = isset($_POST['data']) ? wp_unslash($_POST['data']) : '';
    $data = json_decode($raw, true);

    if (!is_array($data)) {
        wp_send_json_error('Invalid toon data.');
    }

    update_user_meta(get_current_user_id(), 'toonsync_data', $data);

    $active_index = intval(get_user_meta(get_current_user_id(), 'toonsync_active_index', true));
    if (!isset($data[$active_index])) {
        update_user_meta(get_current_user_id(), 'toonsync_active_index', 0);
    }

    wp_send_json_success();
});

/* =========================
   GET TOON DATA
========================= */
add_action('wp_ajax_toonsync_get', function() {
    if (!is_user_logged_in()) {
        wp_send_json_error('You must be logged in.');
    }

    $data = get_user_meta(get_current_user_id(), 'toonsync_data', true);
    $active_index = intval(get_user_meta(get_current_user_id(), 'toonsync_active_index', true));

    wp_send_json_success([
        'toons' => $data,
        'active_index' => $active_index
    ]);
});

/* =========================
   SET ACTIVE TOON
========================= */
add_action('wp_ajax_toonsync_set_active', function() {
    check_ajax_referer('toonsync_nonce', 'nonce');

    if (!is_user_logged_in()) {
        wp_send_json_error('You must be logged in.');
    }

    $index = isset($_POST['index']) ? intval($_POST['index']) : 0;
    $toons = get_user_meta(get_current_user_id(), 'toonsync_data', true);

    if (!is_array($toons) || !isset($toons[$index])) {
        wp_send_json_error('Invalid toon selection.');
    }

    update_user_meta(get_current_user_id(), 'toonsync_active_index', $index);
    wp_send_json_success();
});

/* =========================
   GROUP POST TYPE
========================= */
add_action('init', function() {
    register_post_type('toon_group', [
        'label' => 'Toon Groups',
        'public' => true,
        'supports' => ['title', 'author'],
        'show_in_menu' => true,
        'menu_position' => 25
    ]);
});

/* =========================
   CREATE GROUP
========================= */
add_action('wp_ajax_create_group', function() {
    check_ajax_referer('toonsync_nonce', 'nonce');

    if (!is_user_logged_in()) {
        wp_send_json_error('You must be logged in.');
    }

    $type = isset($_POST['type']) ? sanitize_key($_POST['type']) : '';
    $group_types = dgf_group_types();

    if (!$type || !isset($group_types[$type])) {
        wp_send_json_error('Invalid group type.');
    }

    $toon_data = get_user_meta(get_current_user_id(), 'toonsync_data', true);
    $active_index = intval(get_user_meta(get_current_user_id(), 'toonsync_active_index', true));

    if (!is_array($toon_data) || !isset($toon_data[$active_index])) {
        wp_send_json_error('No active toon synced.');
    }

    $t = $toon_data[$active_index];

    $toon_name = isset($t['toon']['name']) ? sanitize_text_field($t['toon']['name']) : 'Toon';
    $district = isset($_POST['district']) ? sanitize_text_field($_POST['district']) : (isset($t['location']['district']) ? sanitize_text_field($t['location']['district']) : '');
    $zone = isset($_POST['zone']) ? sanitize_text_field($_POST['zone']) : (isset($t['location']['zone']) ? sanitize_text_field($t['location']['zone']) : '');
    $neighborhood = isset($_POST['neighborhood']) ? sanitize_text_field($_POST['neighborhood']) : (isset($t['location']['neighborhood']) ? sanitize_text_field($t['location']['neighborhood']) : '');
    $laff = isset($_POST['laff']) ? intval($_POST['laff']) : (isset($t['laff']['max']) ? intval($t['laff']['max']) : 0);
    $custom_title = isset($_POST['group_title']) ? sanitize_text_field($_POST['group_title']) : '';
    $notes = isset($_POST['notes']) ? sanitize_textarea_field($_POST['notes']) : '';
    $max_members = isset($_POST['max_members']) ? intval($_POST['max_members']) : dgf_default_group_size($type);

    if ($max_members < 1) $max_members = 1;
    if ($max_members > 50) $max_members = 50;

    $gags = isset($t['gags']) ? $t['gags'] : [];
    $tasks = isset($t['tasks']) ? $t['tasks'] : [];
    $invasion = isset($t['invasion']) ? $t['invasion'] : null;
    $beans = isset($t['beans']) ? $t['beans'] : [];
    $cogsuits = isset($t['cogsuits']) ? $t['cogsuits'] : [];
    $fish = isset($t['fish']) ? $t['fish'] : [];
    $flowers = isset($t['flowers']) ? $t['flowers'] : [];
    $golf = isset($t['golf']) ? $t['golf'] : [];
    $racing = isset($t['racing']) ? $t['racing'] : [];
    $rewards = isset($t['rewards']) ? $t['rewards'] : [];
    $cattlelog = isset($t['cattlelog']) ? $t['cattlelog'] : [];
    $tokens = isset($t['tokens']) ? $t['tokens'] : [];

    $title = $custom_title ? $custom_title : ($toon_name . "'s " . $group_types[$type]);

    $group_id = wp_insert_post([
        'post_type' => 'toon_group',
        'post_title' => $title,
        'post_status' => 'publish',
        'post_author' => get_current_user_id()
    ]);

    if (is_wp_error($group_id) || !$group_id) {
        wp_send_json_error('Could not create group.');
    }

    $group_data = [
        'type' => $type,
        'type_label' => $group_types[$type],
        'district' => $district,
        'zone' => $zone,
        'neighborhood' => $neighborhood,
        'laff' => $laff,
        'notes' => $notes,
        'max_members' => $max_members,
        'gags' => $gags,
        'tasks' => $tasks,
        'invasion' => $invasion,
        'beans' => $beans,
        'cogsuits' => $cogsuits,
        'fish' => $fish,
        'flowers' => $flowers,
        'golf' => $golf,
        'racing' => $racing,
        'rewards' => $rewards,
        'cattlelog' => $cattlelog,
        'tokens' => $tokens,
        'creator_toon_name' => $toon_name,
        'members' => [get_current_user_id()],
        'created' => time()
    ];

    update_post_meta($group_id, 'group_data', $group_data);

    wp_send_json_success([
        'group_id' => $group_id,
        'message' => 'Group created successfully.'
    ]);
});

/* =========================
   GET GROUPS
========================= */
add_action('wp_ajax_get_groups', function() {
    if (!is_user_logged_in()) {
        wp_send_json_error('You must be logged in.');
    }

    $user_toon = get_user_meta(get_current_user_id(), 'toonsync_data', true);
    $active_index = intval(get_user_meta(get_current_user_id(), 'toonsync_active_index', true));
    $group_types = dgf_group_types();

    $user_gags = [];
    $user_laff = 0;
    $invasion = null;
    $active_toon_name = '';

    if (is_array($user_toon) && isset($user_toon[$active_index])) {
        $t = $user_toon[$active_index];
        $user_laff = isset($t['laff']['max']) ? intval($t['laff']['max']) : 0;
        $invasion = isset($t['invasion']) ? $t['invasion'] : null;
        $active_toon_name = isset($t['toon']['name']) ? $t['toon']['name'] : '';

        if (!empty($t['gags']) && is_array($t['gags'])) {
            foreach ($t['gags'] as $track => $g) {
                if ($g !== null && isset($g['level'])) {
                    $user_gags[$track] = intval($g['level']);
                }
            }
        }
    }

    $groups = get_posts([
        'post_type' => 'toon_group',
        'numberposts' => -1,
        'post_status' => 'publish',
        'orderby' => 'date',
        'order' => 'DESC'
    ]);

    $data = [];

    foreach ($groups as $g) {
        $meta = get_post_meta($g->ID, 'group_data', true);

        if (!is_array($meta)) {
            continue;
        }

        $type = isset($meta['type']) ? $meta['type'] : '';
        $members = isset($meta['members']) && is_array($meta['members']) ? $meta['members'] : [];
        $required_laff = isset($meta['laff']) ? intval($meta['laff']) : 0;
        $max_members = isset($meta['max_members']) ? intval($meta['max_members']) : dgf_default_group_size($type);
        $is_full = count($members) >= $max_members;

        $eligible = true;

        if ($user_laff < $required_laff) {
            $eligible = false;
        }

        if ($type === 'cfo' && !isset($user_gags['sound'])) {
            $eligible = false;
        }

        if (($type === 'field_office' || $type === 'field_office_4') && !isset($user_gags['sound']) && !isset($user_gags['throw'])) {
            $eligible = false;
        }

        if ($type === 'ceo' && !isset($user_gags['squirt']) && !isset($user_gags['throw'])) {
            $eligible = false;
        }

        $data[] = [
            'id' => $g->ID,
            'title' => $g->post_title,
            'type' => $type,
            'type_label' => isset($group_types[$type]) ? $group_types[$type] : ucfirst(str_replace('_', ' ', $type)),
            'district' => isset($meta['district']) ? $meta['district'] : '',
            'zone' => isset($meta['zone']) ? $meta['zone'] : '',
            'neighborhood' => isset($meta['neighborhood']) ? $meta['neighborhood'] : '',
            'laff' => $required_laff,
            'notes' => isset($meta['notes']) ? $meta['notes'] : '',
            'members' => count($members),
            'max_members' => $max_members,
            'is_full' => $is_full,
            'eligible' => $eligible,
            'invasion' => $invasion,
            'active_toon_name' => $active_toon_name,
            'created' => isset($meta['created']) ? intval($meta['created']) : strtotime($g->post_date)
        ];
    }

    wp_send_json_success($data);
});

/* =========================
   JOIN GROUP
========================= */
add_action('wp_ajax_join_group', function() {
    check_ajax_referer('toonsync_nonce', 'nonce');

    if (!is_user_logged_in()) {
        wp_send_json_error('You must be logged in.');
    }

    $group_id = isset($_POST['group_id']) ? intval($_POST['group_id']) : 0;

    if (!$group_id) {
        wp_send_json_error('Invalid group ID.');
    }

    $meta = get_post_meta($group_id, 'group_data', true);

    if (!is_array($meta)) {
        wp_send_json_error('Group not found.');
    }

    $members = isset($meta['members']) && is_array($meta['members']) ? $meta['members'] : [];
    $max_members = isset($meta['max_members']) ? intval($meta['max_members']) : 4;
    $user_id = get_current_user_id();

    if (in_array($user_id, $members, true)) {
        wp_send_json_success('Already in group.');
    }

    if (count($members) >= $max_members) {
        wp_send_json_error('That group is already full.');
    }

    $members[] = $user_id;
    $meta['members'] = $members;
    update_post_meta($group_id, 'group_data', $meta);

    wp_send_json_success('Joined group.');
});
?>