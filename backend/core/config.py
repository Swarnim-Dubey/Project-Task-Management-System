STATUS_LIST = ["Pending", "In Progress", "Completed"]
PRIORITY_LIST = ["Low", "Medium", "High"]

# this query gives task + name of the person + name of the project
TASK_QUERY = (
    "SELECT task.*, user.name AS assignee_name, project.name AS project_name FROM task "
    "LEFT JOIN user ON task.assigned_to = user.id "
    "LEFT JOIN project ON task.project_id = project.id "
)
