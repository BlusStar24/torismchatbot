from neo4j import GraphDatabase

uri = "neo4j+s://6fafdf0c.databases.neo4j.io"
user = "neo4j"
password = "nK65ad5YFHOa4VINXGa372Mjc504r32yQOA4KZld15I".strip()

query = """
MATCH (new:provinces_new)-[:FORMED_FROM]->(old:Province)
RETURN new.center AS `Tỉnh mới`, collect(old.name) AS `Từ các tỉnh cũ`
ORDER BY new.center;
"""

try:
    driver = GraphDatabase.driver(uri, auth=(user, password))
    with driver.session(database="neo4j") as session:
        result = session.run(query)
        print("✅ Kết quả truy vấn:\n")
        for record in result:
            print(f"- {record['Tỉnh mới']}: {record['Từ các tỉnh cũ']}")
except Exception as e:
    print("❌ Kết nối lỗi hoặc truy vấn lỗi:", e)
finally:
    driver.close()
