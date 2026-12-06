def clean_email(email):
    # 'user123@gmail.com' and 'User123@gmail.com' are the same email
    return str(email).strip().lower()


def count_by_status(tasks):
    counts = {"Pending": 0, "In Progress": 0, "Completed": 0}
    for t in tasks:
        counts[t["status"]] = counts[t["status"]] + 1
    return counts


def get_progress(tasks):
    # progress = percent of tasks that are completed
    if len(tasks) == 0:
        return 0
    done = 0
    for t in tasks:
        if t["status"] == "Completed":
            done = done + 1
    return round(done * 100 / len(tasks))
